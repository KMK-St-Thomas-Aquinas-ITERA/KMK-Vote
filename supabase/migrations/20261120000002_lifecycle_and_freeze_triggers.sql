-- ============================================================================
-- Migration 02: Lifecycle, Freeze, and Immutability Triggers
-- Product: SORA KMK — Sistem E-Voting Keluarga Mahasiswa Katolik ITERA
-- Reference: PRD SORA KMK v1.2 (Sections 5.4, 6, 9.4, 10, 11, 12.4)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Election Lifecycle & Readiness Enforcement Trigger (public.elections)
--    Enforces:
--    - One-way transitions: DRAFT -> OPEN -> CLOSED -> LOCKED
--    - Readiness before OPEN: >= 1 active position, each active position has
--      >= 1 active candidate
--    - Frozen metadata (name, period_key) once status leaves DRAFT
--    - Complete immutability once status is LOCKED
--    - Deletion prohibited once status leaves DRAFT
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.enforce_election_lifecycle()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_active_position_count integer;
  v_empty_position_name text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'DRAFT' THEN
      RAISE EXCEPTION 'Cannot delete election % because its status is % (only DRAFT elections may be deleted)',
        OLD.id, OLD.status
        USING ERRCODE = 'P0001';
    END IF;
    RETURN OLD;
  END IF;

  -- TG_OP = 'INSERT'
  IF TG_OP = 'INSERT' THEN
    NEW.name := btrim(NEW.name);
    NEW.period_key := btrim(NEW.period_key);
    IF NEW.status <> 'DRAFT' THEN
      RAISE EXCEPTION 'New election periods must start in DRAFT status'
        USING ERRCODE = 'P0001';
    END IF;
    RETURN NEW;
  END IF;

  -- TG_OP = 'UPDATE'
  NEW.name := btrim(NEW.name);
  NEW.period_key := btrim(NEW.period_key);

  -- LOCKED elections are completely read-only
  IF OLD.status = 'LOCKED' THEN
    RAISE EXCEPTION 'Election % is LOCKED and cannot be modified', OLD.id
      USING ERRCODE = 'P0001';
  END IF;

  -- Once an election has left DRAFT, name, period_key, and created_* are frozen
  IF OLD.status <> 'DRAFT' THEN
    IF NEW.name IS DISTINCT FROM OLD.name
       OR NEW.period_key IS DISTINCT FROM OLD.period_key
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
       OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
      RAISE EXCEPTION 'Election metadata (name, period_key) is frozen after DRAFT (current status: %)',
        OLD.status
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  -- Validate status transition
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status = 'DRAFT' AND NEW.status = 'OPEN' THEN
      -- Readiness check 1: At least one active position exists
      SELECT count(*)
        INTO v_active_position_count
        FROM public.election_positions ep
       WHERE ep.election_id = NEW.id
         AND ep.is_active = true;

      IF v_active_position_count < 1 THEN
        RAISE EXCEPTION 'Cannot open election %: at least one active position must be configured',
          NEW.id
          USING ERRCODE = 'P0001';
      END IF;

      -- Readiness check 2: Every active position has at least one active candidate
      SELECT ep.name
        INTO v_empty_position_name
        FROM public.election_positions ep
       WHERE ep.election_id = NEW.id
         AND ep.is_active = true
         AND NOT EXISTS (
           SELECT 1
             FROM public.candidates c
            WHERE c.election_id = NEW.id
              AND c.position_id = ep.id
              AND c.is_active = true
         )
       ORDER BY ep.display_order ASC
       LIMIT 1;

      IF v_empty_position_name IS NOT NULL THEN
        RAISE EXCEPTION 'Cannot open election %: active position "%" has no active candidates',
          NEW.id, v_empty_position_name
          USING ERRCODE = 'P0001';
      END IF;

      NEW.opened_at := COALESCE(NEW.opened_at, now());
      NEW.closed_at := NULL;
      NEW.closed_by := NULL;
      NEW.locked_at := NULL;
      NEW.locked_by := NULL;

    ELSIF OLD.status = 'OPEN' AND NEW.status = 'CLOSED' THEN
      NEW.opened_at := OLD.opened_at;
      NEW.opened_by := OLD.opened_by;
      NEW.closed_at := COALESCE(NEW.closed_at, now());
      NEW.locked_at := NULL;
      NEW.locked_by := NULL;

    ELSIF OLD.status = 'CLOSED' AND NEW.status = 'LOCKED' THEN
      NEW.opened_at := OLD.opened_at;
      NEW.opened_by := OLD.opened_by;
      NEW.closed_at := OLD.closed_at;
      NEW.closed_by := OLD.closed_by;
      NEW.locked_at := COALESCE(NEW.locked_at, now());

    ELSE
      RAISE EXCEPTION 'Invalid election status transition from % to % (allowed: DRAFT -> OPEN -> CLOSED -> LOCKED)',
        OLD.status, NEW.status
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_elections_lifecycle ON public.elections;
CREATE TRIGGER trg_elections_lifecycle
  BEFORE INSERT OR UPDATE OR DELETE ON public.elections
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_election_lifecycle();

-- ----------------------------------------------------------------------------
-- 2. Configuration Freeze Trigger (public.election_positions & public.candidates)
--    Enforces PRD Sections 6.1, 9.3 ADM-FR-03/04, 12.4:
--    Positions and candidates can ONLY be inserted, updated, or deleted while
--    their election is in DRAFT status.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.enforce_draft_only_config_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_election_id uuid;
  v_status text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_election_id := OLD.election_id;
  ELSE
    v_election_id := NEW.election_id;
  END IF;

  SELECT e.status
    INTO v_status
    FROM public.elections e
   WHERE e.id = v_election_id;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Target election % does not exist', v_election_id
      USING ERRCODE = 'P0001';
  END IF;

  IF v_status <> 'DRAFT' THEN
    RAISE EXCEPTION 'Configuration on % is frozen because election % has status % (only DRAFT elections can be modified)',
      TG_TABLE_NAME, v_election_id, v_status
      USING ERRCODE = 'P0001';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.election_id IS DISTINCT FROM OLD.election_id THEN
      RAISE EXCEPTION 'Cannot move % record across election periods', TG_TABLE_NAME
        USING ERRCODE = 'P0001';
    END IF;
    NEW.updated_at := now();
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_election_positions_draft_only ON public.election_positions;
CREATE TRIGGER trg_election_positions_draft_only
  BEFORE INSERT OR UPDATE OR DELETE ON public.election_positions
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_draft_only_config_mutation();

DROP TRIGGER IF EXISTS trg_candidates_draft_only ON public.candidates;
CREATE TRIGGER trg_candidates_draft_only
  BEFORE INSERT OR UPDATE OR DELETE ON public.candidates
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_draft_only_config_mutation();

-- ----------------------------------------------------------------------------
-- 3. Participant Integrity & Lifecycle Trigger (public.election_participants)
--    Enforces PRD Sections 5, 6.3, 7.3, 8.4, 10.4:
--    - Participants can only be created or updated while election is OPEN
--    - Participant records cannot be deleted
--    - Email is normalized and 9-digit NIM is derived server-side from email
--    - Once VALIDATED, cannot revert to PENDING or overwrite validated_at/by
--    - Once voted_at is set, participant record is completely immutable
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.enforce_participant_lifecycle_and_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_status text;
  v_derived_nim text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Participant records cannot be deleted'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT e.status
    INTO v_status
    FROM public.elections e
   WHERE e.id = NEW.election_id;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Election % does not exist', NEW.election_id
      USING ERRCODE = 'P0001';
  END IF;

  IF v_status <> 'OPEN' THEN
    RAISE EXCEPTION 'Participant records can only be created or modified while election is OPEN (current status: %)',
      v_status
      USING ERRCODE = 'P0001';
  END IF;

  -- Server-side email normalization and 9-digit NIM extraction
  NEW.email_normalized := private.normalize_email(NEW.email_normalized);
  v_derived_nim := private.extract_itera_nim(NEW.email_normalized);

  IF v_derived_nim IS NULL THEN
    RAISE EXCEPTION 'Gunakan akun Google mahasiswa ITERA dengan format email institusi yang benar (nama.NIM@student.itera.ac.id dengan 9 digit NIM)'
      USING ERRCODE = 'P0001';
  END IF;

  NEW.nim := v_derived_nim;

  IF TG_OP = 'UPDATE' THEN
    -- Identity columns are immutable
    IF NEW.election_id IS DISTINCT FROM OLD.election_id
       OR NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id
       OR NEW.email_normalized IS DISTINCT FROM OLD.email_normalized
       OR NEW.nim IS DISTINCT FROM OLD.nim THEN
      RAISE EXCEPTION 'Participant identity fields (election_id, auth_user_id, email_normalized, nim) are immutable'
        USING ERRCODE = 'P0001';
    END IF;

    -- Once voted_at is set, no further updates are permitted
    IF OLD.voted_at IS NOT NULL THEN
      RAISE EXCEPTION 'Participant has already voted in this election period; record is immutable'
        USING ERRCODE = 'P0001';
    END IF;

    -- Once VALIDATED, validation_status, validated_at, and validated_by cannot be reverted or overwritten
    IF OLD.validation_status = 'VALIDATED' THEN
      IF NEW.validation_status <> 'VALIDATED'
         OR NEW.validated_at IS DISTINCT FROM OLD.validated_at
         OR NEW.validated_by IS DISTINCT FROM OLD.validated_by THEN
        RAISE EXCEPTION 'Validation decision is final and cannot be reverted or overwritten'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_election_participants_integrity ON public.election_participants;
CREATE TRIGGER trg_election_participants_integrity
  BEFORE INSERT OR UPDATE OR DELETE ON public.election_participants
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_participant_lifecycle_and_integrity();

-- ----------------------------------------------------------------------------
-- 4. Ballot & Ballot Selection Trigger (public.ballots & public.ballot_selections)
--    Enforces PRD Sections 7.3 VOT-FR-08, 10.7, 11.1, 11.2:
--    - Ballots and selections are strictly immutable (no UPDATE or DELETE)
--    - Can only be inserted when the target election is OPEN
--    - Can ONLY be inserted from inside the trusted cast_vote() RPC transaction
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.enforce_ballot_write_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_status text;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    RAISE EXCEPTION 'Ballots and ballot selections are immutable and cannot be modified or deleted'
      USING ERRCODE = 'P0001';
  END IF;

  -- TG_OP = 'INSERT': verify execution comes from trusted cast_vote RPC
  IF COALESCE(current_setting('sora.in_cast_vote_rpc', true), '') <> 'true' THEN
    RAISE EXCEPTION 'Direct insertion into % is forbidden; ballots must be submitted via public.cast_vote()',
      TG_TABLE_NAME
      USING ERRCODE = '42501';
  END IF;

  SELECT e.status
    INTO v_status
    FROM public.elections e
   WHERE e.id = NEW.election_id;

  IF v_status IS DISTINCT FROM 'OPEN' THEN
    RAISE EXCEPTION 'Ballots can only be recorded while the election is OPEN (current status: %)',
      COALESCE(v_status, 'UNKNOWN')
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ballots_write_guard ON public.ballots;
CREATE TRIGGER trg_ballots_write_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.ballots
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_ballot_write_guard();

DROP TRIGGER IF EXISTS trg_ballot_selections_write_guard ON public.ballot_selections;
CREATE TRIGGER trg_ballot_selections_write_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.ballot_selections
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_ballot_write_guard();

-- ----------------------------------------------------------------------------
-- 5. Staff Access Integrity & Last-Admin Protection Trigger (public.staff_access)
--    Enforces PRD Section 10.3:
--    - Normalizes email automatically
--    - Prevents deactivating, downgrading, or deleting the last active ADMIN
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.enforce_staff_access_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_remaining_admins integer;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.role = 'ADMIN' AND OLD.is_active = true THEN
      SELECT count(*)
        INTO v_remaining_admins
        FROM public.staff_access sa
       WHERE sa.role = 'ADMIN'
         AND sa.is_active = true
         AND sa.id <> OLD.id;

      IF v_remaining_admins < 1 THEN
        RAISE EXCEPTION 'Cannot remove the last active ADMIN account'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
    RETURN OLD;
  END IF;

  NEW.email_normalized := private.normalize_email(NEW.email_normalized);

  IF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();
    IF OLD.role = 'ADMIN' AND OLD.is_active = true
       AND (NEW.role <> 'ADMIN' OR NEW.is_active = false) THEN
      SELECT count(*)
        INTO v_remaining_admins
        FROM public.staff_access sa
       WHERE sa.role = 'ADMIN'
         AND sa.is_active = true
         AND sa.id <> OLD.id;

      IF v_remaining_admins < 1 THEN
        RAISE EXCEPTION 'Cannot deactivate or downgrade the last active ADMIN account'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_staff_access_integrity ON public.staff_access;
CREATE TRIGGER trg_staff_access_integrity
  BEFORE INSERT OR UPDATE OR DELETE ON public.staff_access
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_staff_access_integrity();

-- ----------------------------------------------------------------------------
-- 6. Audit Log Append-Only Trigger (public.audit_logs)
--    Enforces PRD Section 10.8 & 12.6:
--    - Audit logs are append-only; no UPDATE or DELETE is allowed
--    - Ensures no ballot_id or candidate selection keys appear in metadata
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.enforce_audit_log_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    RAISE EXCEPTION 'Audit logs are append-only and cannot be modified or deleted'
      USING ERRCODE = 'P0001';
  END IF;

  IF NEW.metadata ?| ARRAY['ballot_id', 'ballot_selections', 'selected_candidates', 'candidate_selections'] THEN
    RAISE EXCEPTION 'Audit logs must never record ballot IDs or individual candidate selections'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_immutability ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_audit_log_immutability();
