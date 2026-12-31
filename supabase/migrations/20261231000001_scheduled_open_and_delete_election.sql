-- ============================================================================
-- Migration 08: Scheduled Auto-Open (DRAFT -> OPEN) & Admin Delete Election RPC
-- Product: SORA KMK — Sistem Online Pemira KMK ITERA
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Optional scheduled_open_at column on public.elections
-- ----------------------------------------------------------------------------
ALTER TABLE public.elections
  ADD COLUMN IF NOT EXISTS scheduled_open_at timestamptz;

CREATE INDEX IF NOT EXISTS elections_scheduled_open_idx
  ON public.elections (scheduled_open_at)
  WHERE status = 'DRAFT' AND scheduled_open_at IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. Update lifecycle & freeze triggers to permit trusted cascade delete
--    strictly inside public.delete_election() (sora.in_delete_election_rpc = 'true')
--    while keeping direct DELETE from clients strictly blocked.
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
  v_in_delete_rpc boolean;
BEGIN
  v_in_delete_rpc := COALESCE(current_setting('sora.in_delete_election_rpc', true), '') = 'true';

  IF TG_OP = 'DELETE' THEN
    IF OLD.status = 'OPEN' THEN
      RAISE EXCEPTION 'Periode berstatus OPEN tidak dapat dihapus. Tutup periode terlebih dahulu.'
        USING ERRCODE = 'P0001';
    END IF;
    IF OLD.status <> 'DRAFT' AND NOT v_in_delete_rpc THEN
      RAISE EXCEPTION 'Cannot delete election % because its status is % (use public.delete_election RPC)',
        OLD.id, OLD.status
        USING ERRCODE = 'P0001';
    END IF;
    RETURN OLD;
  END IF;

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

  IF OLD.status = 'LOCKED' THEN
    RAISE EXCEPTION 'Election % is LOCKED and cannot be modified', OLD.id
      USING ERRCODE = 'P0001';
  END IF;

  IF OLD.status <> 'DRAFT' THEN
    IF NEW.name IS DISTINCT FROM OLD.name
       OR NEW.period_key IS DISTINCT FROM OLD.period_key
       OR NEW.scheduled_open_at IS DISTINCT FROM OLD.scheduled_open_at
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
       OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
      RAISE EXCEPTION 'Election metadata (name, period_key, scheduled_open_at) is frozen after DRAFT (current status: %)',
        OLD.status
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status = 'DRAFT' AND NEW.status = 'OPEN' THEN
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
    IF COALESCE(current_setting('sora.in_delete_election_rpc', true), '') = 'true' THEN
      RETURN OLD;
    END IF;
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

CREATE OR REPLACE FUNCTION private.enforce_dpt_integrity()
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
    IF COALESCE(current_setting('sora.in_delete_election_rpc', true), '') = 'true' THEN
      RETURN OLD;
    END IF;
    SELECT e.status INTO v_status FROM public.elections e WHERE e.id = OLD.election_id;
    IF v_status IS DISTINCT FROM 'DRAFT' THEN
      RAISE EXCEPTION 'Data DPT hanya dapat dihapus saat periode berstatus DRAFT (status saat ini: %)',
        COALESCE(v_status, 'UNKNOWN')
        USING ERRCODE = 'P0001';
    END IF;
    IF OLD.voted_at IS NOT NULL THEN
      RAISE EXCEPTION 'Baris DPT yang sudah memilih tidak dapat dihapus'
        USING ERRCODE = 'P0001';
    END IF;
    RETURN OLD;
  END IF;

  NEW.nim := btrim(NEW.nim);
  NEW.full_name := btrim(NEW.full_name);
  NEW.faculty := NULLIF(btrim(NEW.faculty), '');
  NEW.study_program := NULLIF(btrim(NEW.study_program), '');
  NEW.gender := NULLIF(upper(btrim(NEW.gender)), '');
  NEW.notes := NULLIF(btrim(NEW.notes), '');

  IF NEW.email_normalized IS NOT NULL THEN
    NEW.email_normalized := private.normalize_email(NEW.email_normalized);
    v_derived_nim := private.extract_itera_nim(NEW.email_normalized);
    IF v_derived_nim IS NULL OR v_derived_nim <> NEW.nim THEN
      RAISE EXCEPTION 'Email mahasiswa tidak sesuai dengan NIM % pada DPT', NEW.nim
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  SELECT e.status INTO v_status FROM public.elections e WHERE e.id = NEW.election_id;
  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Election % does not exist', NEW.election_id
      USING ERRCODE = 'P0002';
  END IF;

  IF v_status NOT IN ('DRAFT', 'OPEN') THEN
    RAISE EXCEPTION 'Perubahan DPT ditolak karena periode berstatus % (hanya diizinkan saat DRAFT atau OPEN)',
      v_status
      USING ERRCODE = 'P0001';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.election_id IS DISTINCT FROM OLD.election_id
       OR NEW.nim IS DISTINCT FROM OLD.nim THEN
      RAISE EXCEPTION 'election_id dan nim pada baris DPT tidak dapat diubah'
        USING ERRCODE = 'P0001';
    END IF;

    IF OLD.voted_at IS NOT NULL THEN
      RAISE EXCEPTION 'Pemilih DPT ini sudah menggunakan hak pilih; data tidak dapat diubah'
        USING ERRCODE = 'P0001';
    END IF;

    IF OLD.auth_user_id IS NOT NULL AND NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id THEN
      RAISE EXCEPTION 'Baris DPT sudah terikat ke akun Google lain pada periode ini'
        USING ERRCODE = '23505';
    END IF;

    IF OLD.email_normalized IS NOT NULL AND NEW.email_normalized IS DISTINCT FROM OLD.email_normalized THEN
      RAISE EXCEPTION 'Baris DPT sudah terikat ke email Google lain pada periode ini'
        USING ERRCODE = '23505';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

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
    IF COALESCE(current_setting('sora.in_delete_election_rpc', true), '') = 'true' THEN
      RETURN OLD;
    END IF;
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

  NEW.email_normalized := private.normalize_email(NEW.email_normalized);
  v_derived_nim := private.extract_itera_nim(NEW.email_normalized);

  IF v_derived_nim IS NULL THEN
    RAISE EXCEPTION 'Gunakan akun Google mahasiswa ITERA dengan format email institusi yang benar (nama.NIM@student.itera.ac.id dengan 9 digit NIM)'
      USING ERRCODE = 'P0001';
  END IF;

  NEW.nim := v_derived_nim;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.election_id IS DISTINCT FROM OLD.election_id
       OR NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id
       OR NEW.email_normalized IS DISTINCT FROM OLD.email_normalized
       OR NEW.nim IS DISTINCT FROM OLD.nim THEN
      RAISE EXCEPTION 'Participant identity fields (election_id, auth_user_id, email_normalized, nim) are immutable'
        USING ERRCODE = 'P0001';
    END IF;

    IF OLD.voted_at IS NOT NULL THEN
      RAISE EXCEPTION 'Participant has already voted in this election period; record is immutable'
        USING ERRCODE = 'P0001';
    END IF;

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

CREATE OR REPLACE FUNCTION private.enforce_ballot_write_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_status text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF COALESCE(current_setting('sora.in_delete_election_rpc', true), '') = 'true' THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'Ballots and ballot selections are immutable and cannot be modified or deleted'
      USING ERRCODE = 'P0001';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Ballots and ballot selections are immutable and cannot be modified or deleted'
      USING ERRCODE = 'P0001';
  END IF;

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

-- ----------------------------------------------------------------------------
-- 3. Admin RPC: public.delete_election(p_election_id uuid, p_reason text)
--    Allows active ADMIN to permanently delete DRAFT, CLOSED, or LOCKED periods
--    (OPEN is blocked so live voting cannot be deleted accidentally).
--    Logs an immutable audit entry with non-secret aggregate counts.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_election(
  p_election_id uuid,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_reason text;
  v_election public.elections%ROWTYPE;
  v_dpt_count integer;
  v_voted_count integer;
  v_position_count integer;
  v_candidate_count integer;
BEGIN
  IF NOT private.is_active_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Admin aktif yang dapat menghapus periode pemilihan.'
      USING ERRCODE = '42501';
  END IF;

  v_uid := auth.uid();
  v_reason := NULLIF(btrim(COALESCE(p_reason, '')), '');
  IF v_reason IS NULL OR char_length(v_reason) < 3 THEN
    RAISE EXCEPTION 'Alasan penghapusan periode wajib diisi (minimal 3 karakter).'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT *
    INTO v_election
    FROM public.elections e
   WHERE e.id = p_election_id
     FOR UPDATE;

  IF v_election.id IS NULL THEN
    RAISE EXCEPTION 'Periode pemilihan tidak ditemukan.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_election.status = 'OPEN' THEN
    RAISE EXCEPTION 'Periode berstatus OPEN tidak dapat dihapus. Tutup periode terlebih dahulu.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*)::int, count(*) FILTER (WHERE voted_at IS NOT NULL)::int
    INTO v_dpt_count, v_voted_count
    FROM public.election_dpt
   WHERE election_id = p_election_id;

  SELECT count(*)::int
    INTO v_position_count
    FROM public.election_positions
   WHERE election_id = p_election_id;

  SELECT count(*)::int
    INTO v_candidate_count
    FROM public.candidates
   WHERE election_id = p_election_id;

  PERFORM set_config('sora.in_delete_election_rpc', 'true', true);

  DELETE FROM public.elections
   WHERE id = p_election_id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id,
    actor_role,
    election_id,
    action,
    target_type,
    target_id,
    reason,
    metadata
  ) VALUES (
    v_uid,
    'ADMIN',
    NULL,
    'ELECTION_DELETED',
    'election',
    p_election_id,
    v_reason,
    jsonb_build_object(
      'deleted_election_name', v_election.name,
      'deleted_period_key', v_election.period_key,
      'previous_status', v_election.status,
      'dpt_count', v_dpt_count,
      'voted_count', v_voted_count,
      'position_count', v_position_count,
      'candidate_count', v_candidate_count
    )
  );

  RETURN jsonb_build_object(
    'status', 'DELETED',
    'deleted_election_id', p_election_id,
    'deleted_name', v_election.name,
    'previous_status', v_election.status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.delete_election(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_election(uuid, text) TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Scheduled DRAFT -> OPEN processor + pg_cron job (runs every minute)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.process_scheduled_election_opens()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_has_open boolean;
  v_candidate public.elections%ROWTYPE;
  v_active_positions integer;
  v_empty_positions integer;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.elections WHERE status = 'OPEN'
  ) INTO v_has_open;

  IF v_has_open THEN
    RETURN 0;
  END IF;

  SELECT *
    INTO v_candidate
    FROM public.elections e
   WHERE e.status = 'DRAFT'
     AND e.scheduled_open_at IS NOT NULL
     AND e.scheduled_open_at <= now()
   ORDER BY e.scheduled_open_at ASC
   LIMIT 1
     FOR UPDATE SKIP LOCKED;

  IF v_candidate.id IS NULL THEN
    RETURN 0;
  END IF;

  -- Readiness check before opening
  SELECT count(*)::int
    INTO v_active_positions
    FROM public.election_positions ep
   WHERE ep.election_id = v_candidate.id
     AND ep.is_active = true;

  IF v_active_positions < 1 THEN
    RETURN 0;
  END IF;

  SELECT count(*)::int
    INTO v_empty_positions
    FROM public.election_positions ep
   WHERE ep.election_id = v_candidate.id
     AND ep.is_active = true
     AND NOT EXISTS (
       SELECT 1
         FROM public.candidates c
        WHERE c.election_id = v_candidate.id
          AND c.position_id = ep.id
          AND c.is_active = true
     );

  IF v_empty_positions > 0 THEN
    RETURN 0;
  END IF;

  UPDATE public.elections
     SET status = 'OPEN',
         opened_at = now(),
         opened_by = NULL
   WHERE id = v_candidate.id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id,
    actor_role,
    election_id,
    action,
    target_type,
    target_id,
    reason,
    metadata
  ) VALUES (
    NULL,
    'SYSTEM',
    v_candidate.id,
    'ELECTION_AUTO_OPENED',
    'election',
    v_candidate.id,
    'Dibuka otomatis sesuai jadwal pembukaan',
    jsonb_build_object(
      'election_name', v_candidate.name,
      'period_key', v_candidate.period_key,
      'scheduled_open_at', v_candidate.scheduled_open_at
    )
  );

  RETURN 1;
END;
$$;

-- Register pg_cron job idempotently when pg_cron extension is available
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cron') THEN
    PERFORM cron.unschedule(jobid)
       FROM cron.job
      WHERE jobname = 'sora_auto_open_elections';

    PERFORM cron.schedule(
      'sora_auto_open_elections',
      '* * * * *',
      $cron$SELECT private.process_scheduled_election_opens();$cron$
    );
  END IF;
EXCEPTION
  WHEN insufficient_privilege OR undefined_table OR undefined_function THEN
    RAISE NOTICE 'pg_cron not available in this environment; skipping cron schedule';
END;
$$;
