-- ============================================================================
-- Migration 04: Transactional Security Definer RPCs
-- Product: SORA KMK — Sistem E-Voting Keluarga Mahasiswa Katolik ITERA
-- Reference: PRD SORA KMK v1.2 (Sections 5, 6, 7, 8, 9, 11, 12)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Controlled First-Admin Bootstrap (`public.bootstrap_first_admin`)
--    PRD Section 3.3 & 9.3 ADM-FR-01:
--    Can ONLY succeed when there are zero active ADMIN accounts in staff_access.
--    Restricted to postgres/service_role (not callable by anon or authenticated).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bootstrap_first_admin(p_email text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_norm_email text;
  v_existing_admin_count integer;
  v_staff public.staff_access%ROWTYPE;
BEGIN
  IF p_email IS NULL OR btrim(p_email) = '' THEN
    RAISE EXCEPTION 'Admin email is required'
      USING ERRCODE = '22023';
  END IF;

  v_norm_email := private.normalize_email(p_email);

  LOCK TABLE public.staff_access IN EXCLUSIVE MODE;

  SELECT count(*)
    INTO v_existing_admin_count
    FROM public.staff_access sa
   WHERE sa.role = 'ADMIN'
     AND sa.is_active = true;

  IF v_existing_admin_count > 0 THEN
    RAISE EXCEPTION 'Bootstrap denied: an active ADMIN already exists. Use manage_staff_access as an authenticated ADMIN.'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.staff_access (email_normalized, role, is_active, created_by)
  VALUES (v_norm_email, 'ADMIN', true, (SELECT auth.uid()))
  ON CONFLICT (email_normalized) DO UPDATE
    SET role = 'ADMIN',
        is_active = true,
        updated_at = now()
  RETURNING * INTO v_staff;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, election_id, action, target_type, target_id, reason, metadata
  )
  VALUES (
    (SELECT auth.uid()),
    'SYSTEM',
    NULL,
    'BOOTSTRAP_FIRST_ADMIN',
    'staff_access',
    v_staff.id::text,
    'Initial controlled bootstrap of Admin/Main account',
    jsonb_build_object('email_normalized', v_staff.email_normalized, 'role', v_staff.role)
  );

  RETURN jsonb_build_object(
    'id', v_staff.id,
    'email_normalized', v_staff.email_normalized,
    'role', v_staff.role,
    'is_active', v_staff.is_active
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.bootstrap_first_admin(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_first_admin(text) TO postgres, service_role;

-- ----------------------------------------------------------------------------
-- 2. Staff Access Management (`public.manage_staff_access`)
--    PRD Section 9.3 ADM-FR-05 & ADM-FR-10:
--    Allows an active ADMIN to add, update, activate, or deactivate VALIDATOR
--    or ADMIN emails and records an audit log entry.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.manage_staff_access(
  p_email text,
  p_role text,
  p_is_active boolean,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_uid uuid;
  v_norm_email text;
  v_staff public.staff_access%ROWTYPE;
BEGIN
  v_actor_uid := (SELECT auth.uid());
  IF v_actor_uid IS NULL OR NOT (SELECT private.is_active_admin()) THEN
    RAISE EXCEPTION 'Access denied: only an active ADMIN can manage staff access'
      USING ERRCODE = '42501';
  END IF;

  IF p_email IS NULL OR btrim(p_email) = '' THEN
    RAISE EXCEPTION 'Staff email is required'
      USING ERRCODE = '22023';
  END IF;

  IF p_role NOT IN ('ADMIN', 'VALIDATOR') THEN
    RAISE EXCEPTION 'Invalid staff role: % (expected ADMIN or VALIDATOR)', p_role
      USING ERRCODE = '22023';
  END IF;

  v_norm_email := private.normalize_email(p_email);

  INSERT INTO public.staff_access (email_normalized, role, is_active, created_by)
  VALUES (v_norm_email, p_role, COALESCE(p_is_active, true), v_actor_uid)
  ON CONFLICT (email_normalized) DO UPDATE
    SET role = EXCLUDED.role,
        is_active = EXCLUDED.is_active,
        updated_at = now()
  RETURNING * INTO v_staff;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, election_id, action, target_type, target_id, reason, metadata
  )
  VALUES (
    v_actor_uid,
    'ADMIN',
    NULL,
    'MANAGE_STAFF_ACCESS',
    'staff_access',
    v_staff.id::text,
    p_reason,
    jsonb_build_object(
      'email_normalized', v_staff.email_normalized,
      'role', v_staff.role,
      'is_active', v_staff.is_active
    )
  );

  RETURN jsonb_build_object(
    'id', v_staff.id,
    'email_normalized', v_staff.email_normalized,
    'role', v_staff.role,
    'is_active', v_staff.is_active,
    'updated_at', v_staff.updated_at
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.manage_staff_access(text, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_staff_access(text, text, boolean, text) TO authenticated, service_role, postgres;

-- ----------------------------------------------------------------------------
-- 3. Manual Election Lifecycle Transitions
--    (`transition_election_status`, `open_election`, `close_election`, `lock_election`)
--    PRD Sections 6.1, 6.2, 9.3 ADM-FR-02, ADM-FR-07, 9.4
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.transition_election_status(
  p_election_id uuid,
  p_target_status text,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_uid uuid;
  v_election public.elections%ROWTYPE;
  v_old_status text;
  v_other_open_id uuid;
BEGIN
  v_actor_uid := (SELECT auth.uid());
  IF v_actor_uid IS NULL OR NOT (SELECT private.is_active_admin()) THEN
    RAISE EXCEPTION 'Access denied: only an active ADMIN can change election status'
      USING ERRCODE = '42501';
  END IF;

  IF p_target_status NOT IN ('OPEN', 'CLOSED', 'LOCKED') THEN
    RAISE EXCEPTION 'Invalid target election status: %', p_target_status
      USING ERRCODE = '22023';
  END IF;

  -- Lock table row for atomic status transition
  SELECT *
    INTO v_election
    FROM public.elections e
   WHERE e.id = p_election_id
     FOR UPDATE;

  IF v_election.id IS NULL THEN
    RAISE EXCEPTION 'Election % not found', p_election_id
      USING ERRCODE = 'P0002';
  END IF;

  v_old_status := v_election.status;

  IF p_target_status = 'OPEN' THEN
    -- Explicit friendly check before unique index for single OPEN election
    SELECT e.id
      INTO v_other_open_id
      FROM public.elections e
     WHERE e.status = 'OPEN'
       AND e.id <> p_election_id
     LIMIT 1;

    IF v_other_open_id IS NOT NULL THEN
      RAISE EXCEPTION 'Cannot open election % because another election (%) is currently OPEN',
        p_election_id, v_other_open_id
        USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.elections
       SET status = 'OPEN',
           opened_by = v_actor_uid,
           opened_at = now()
     WHERE id = p_election_id
     RETURNING * INTO v_election;

  ELSIF p_target_status = 'CLOSED' THEN
    UPDATE public.elections
       SET status = 'CLOSED',
           closed_by = v_actor_uid,
           closed_at = now()
     WHERE id = p_election_id
     RETURNING * INTO v_election;

  ELSIF p_target_status = 'LOCKED' THEN
    UPDATE public.elections
       SET status = 'LOCKED',
           locked_by = v_actor_uid,
           locked_at = now()
     WHERE id = p_election_id
     RETURNING * INTO v_election;
  END IF;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, election_id, action, target_type, target_id, reason, metadata
  )
  VALUES (
    v_actor_uid,
    'ADMIN',
    v_election.id,
    'TRANSITION_ELECTION_' || p_target_status,
    'elections',
    v_election.id::text,
    p_reason,
    jsonb_build_object(
      'previous_status', v_old_status,
      'new_status', v_election.status,
      'period_key', v_election.period_key
    )
  );

  RETURN jsonb_build_object(
    'id', v_election.id,
    'name', v_election.name,
    'period_key', v_election.period_key,
    'previous_status', v_old_status,
    'status', v_election.status,
    'opened_at', v_election.opened_at,
    'closed_at', v_election.closed_at,
    'locked_at', v_election.locked_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.open_election(
  p_election_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.transition_election_status(p_election_id, 'OPEN', p_reason);
$$;

CREATE OR REPLACE FUNCTION public.close_election(
  p_election_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.transition_election_status(p_election_id, 'CLOSED', p_reason);
$$;

CREATE OR REPLACE FUNCTION public.lock_election(
  p_election_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.transition_election_status(p_election_id, 'LOCKED', p_reason);
$$;

REVOKE EXECUTE ON FUNCTION
  public.transition_election_status(uuid, text, text),
  public.open_election(uuid, text),
  public.close_election(uuid, text),
  public.lock_election(uuid, text)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  public.transition_election_status(uuid, text, text),
  public.open_election(uuid, text),
  public.close_election(uuid, text),
  public.lock_election(uuid, text)
TO authenticated, service_role, postgres;

-- ----------------------------------------------------------------------------
-- 4. Voter Login & Idempotent Participant Registration
--    (`public.register_or_get_participant` & `public.get_my_voter_status`)
--    PRD Sections 5, 6.3, 7.3 VOT-FR-01..04:
--    - Derives email & 9-digit NIM strictly from authenticated session
--    - If no election is OPEN, creates NO record and returns NO_OPEN_ELECTION
--    - If an election is OPEN, finds or creates the single participant row
--    - Repeated calls never duplicate rows, never record login timestamps,
--      and never reset validation_status or voted_at.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_or_get_participant(
  p_display_name text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_email text;
  v_nim text;
  v_display_name text;
  v_open_election public.elections%ROWTYPE;
  v_participant public.election_participants%ROWTYPE;
  v_conflict_by_user public.election_participants%ROWTYPE;
  v_conflict_by_email public.election_participants%ROWTYPE;
  v_derived_status text;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  v_email := (SELECT private.current_user_email());
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Authenticated user does not have a valid email address'
      USING ERRCODE = '42501';
  END IF;

  v_nim := private.extract_itera_nim(v_email);
  IF v_nim IS NULL THEN
    RAISE EXCEPTION 'Gunakan akun Google mahasiswa ITERA dengan format email institusi yang benar.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Check if there is currently an OPEN election period
  SELECT *
    INTO v_open_election
    FROM public.elections e
   WHERE e.status = 'OPEN'
   LIMIT 1;

  -- PRD Section 6.3 & VOT-FR-02: Do NOT create participant records when no election is OPEN
  IF v_open_election.id IS NULL THEN
    RETURN jsonb_build_object(
      'status', 'NO_OPEN_ELECTION',
      'message', 'Belum ada periode pemilihan yang sedang dibuka.',
      'participant', NULL
    );
  END IF;

  -- Resolve display name from parameter or auth.users metadata if available
  v_display_name := NULLIF(btrim(p_display_name), '');
  IF v_display_name IS NULL THEN
    SELECT COALESCE(
             NULLIF(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
             NULLIF(btrim(u.raw_user_meta_data ->> 'name'), '')
           )
      INTO v_display_name
      FROM auth.users u
     WHERE u.id = v_uid;
  END IF;

  -- Check for existing record by (election_id, auth_user_id) or (election_id, email_normalized)
  SELECT *
    INTO v_conflict_by_user
    FROM public.election_participants ep
   WHERE ep.election_id = v_open_election.id
     AND ep.auth_user_id = v_uid;

  SELECT *
    INTO v_conflict_by_email
    FROM public.election_participants ep
   WHERE ep.election_id = v_open_election.id
     AND ep.email_normalized = v_email;

  -- PRD Section 5.4 & EC-22: Stop safely if account/email uniqueness conflicts
  IF v_conflict_by_user.id IS NOT NULL AND v_conflict_by_user.email_normalized <> v_email THEN
    RAISE EXCEPTION 'Konflik identitas: akun autentikasi ini sudah terdaftar dengan email berbeda pada periode ini.'
      USING ERRCODE = '23505';
  END IF;

  IF v_conflict_by_email.id IS NOT NULL AND v_conflict_by_email.auth_user_id <> v_uid THEN
    RAISE EXCEPTION 'Konflik identitas: email mahasiswa ini sudah terhubung dengan akun autentikasi lain pada periode ini.'
      USING ERRCODE = '23505';
  END IF;

  IF v_conflict_by_user.id IS NOT NULL THEN
    v_participant := v_conflict_by_user;
  ELSE
    -- Safe concurrent insert; ON CONFLICT DO NOTHING then SELECT preserves all existing columns
    INSERT INTO public.election_participants (
      election_id,
      auth_user_id,
      email_normalized,
      nim,
      display_name,
      validation_status
    )
    VALUES (
      v_open_election.id,
      v_uid,
      v_email,
      v_nim,
      v_display_name,
      'PENDING'
    )
    ON CONFLICT (election_id, email_normalized) DO NOTHING
    RETURNING * INTO v_participant;

    IF v_participant.id IS NULL THEN
      SELECT *
        INTO v_participant
        FROM public.election_participants ep
       WHERE ep.election_id = v_open_election.id
         AND ep.email_normalized = v_email
         AND ep.auth_user_id = v_uid;

      IF v_participant.id IS NULL THEN
        RAISE EXCEPTION 'Konflik identitas unik saat mendaftarkan partisipan pada periode ini.'
          USING ERRCODE = '23505';
      END IF;
    END IF;
  END IF;

  -- PRD Section 7.3 VOT-FR-03 & 10.4: Derived display status
  IF v_participant.voted_at IS NOT NULL THEN
    v_derived_status := 'VOTED';
  ELSIF v_participant.validation_status = 'VALIDATED' THEN
    v_derived_status := 'VALIDATED';
  ELSE
    v_derived_status := 'PENDING';
  END IF;

  RETURN jsonb_build_object(
    'status', 'OK',
    'election', jsonb_build_object(
      'id', v_open_election.id,
      'name', v_open_election.name,
      'period_key', v_open_election.period_key,
      'status', v_open_election.status
    ),
    'participant', jsonb_build_object(
      'id', v_participant.id,
      'election_id', v_participant.election_id,
      'email_normalized', v_participant.email_normalized,
      'nim', v_participant.nim,
      'display_name', v_participant.display_name,
      'validation_status', v_participant.validation_status,
      'validated_at', v_participant.validated_at,
      'voted_at', v_participant.voted_at,
      'voter_status', v_derived_status
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_voter_status(
  p_election_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_email text;
  v_nim text;
  v_election public.elections%ROWTYPE;
  v_participant public.election_participants%ROWTYPE;
  v_derived_status text;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  v_email := (SELECT private.current_user_email());
  v_nim := private.extract_itera_nim(COALESCE(v_email, ''));

  IF p_election_id IS NOT NULL THEN
    SELECT * INTO v_election FROM public.elections e WHERE e.id = p_election_id;
  ELSE
    SELECT * INTO v_election FROM public.elections e WHERE e.status = 'OPEN' LIMIT 1;
    IF v_election.id IS NULL THEN
      SELECT *
        INTO v_election
        FROM public.elections e
       WHERE e.status IN ('CLOSED', 'LOCKED')
       ORDER BY e.closed_at DESC NULLS LAST, e.created_at DESC
       LIMIT 1;
    END IF;
  END IF;

  IF v_election.id IS NULL THEN
    RETURN jsonb_build_object(
      'election', NULL,
      'participant', NULL,
      'is_valid_itera_email', (v_nim IS NOT NULL)
    );
  END IF;

  SELECT *
    INTO v_participant
    FROM public.election_participants ep
   WHERE ep.election_id = v_election.id
     AND ep.auth_user_id = v_uid;

  IF v_participant.id IS NULL THEN
    RETURN jsonb_build_object(
      'election', jsonb_build_object(
        'id', v_election.id,
        'name', v_election.name,
        'period_key', v_election.period_key,
        'status', v_election.status
      ),
      'participant', NULL,
      'is_valid_itera_email', (v_nim IS NOT NULL)
    );
  END IF;

  IF v_participant.voted_at IS NOT NULL THEN
    v_derived_status := 'VOTED';
  ELSIF v_participant.validation_status = 'VALIDATED' THEN
    v_derived_status := 'VALIDATED';
  ELSE
    v_derived_status := 'PENDING';
  END IF;

  RETURN jsonb_build_object(
    'election', jsonb_build_object(
      'id', v_election.id,
      'name', v_election.name,
      'period_key', v_election.period_key,
      'status', v_election.status
    ),
    'participant', jsonb_build_object(
      'id', v_participant.id,
      'election_id', v_participant.election_id,
      'email_normalized', v_participant.email_normalized,
      'nim', v_participant.nim,
      'display_name', v_participant.display_name,
      'validation_status', v_participant.validation_status,
      'validated_at', v_participant.validated_at,
      'voted_at', v_participant.voted_at,
      'voter_status', v_derived_status
    ),
    'is_valid_itera_email', true
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION
  public.register_or_get_participant(text),
  public.get_my_voter_status(uuid)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  public.register_or_get_participant(text),
  public.get_my_voter_status(uuid)
TO authenticated, service_role, postgres;

-- ----------------------------------------------------------------------------
-- 5. Physical Voter Verification (`public.validate_participant`)
--    PRD Section 8.4 VAL-FR-04 & VAL-FR-06:
--    - Callable ONLY by an active VALIDATOR (or active ADMIN if needed; PRD
--      specifies active VALIDATOR role in staff_access)
--    - Election must be OPEN
--    - Participant must be PENDING and voted_at IS NULL
--    - Sets validation_status = 'VALIDATED', validated_at = now(), validated_by
--    - Logs approval in audit_logs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_participant(
  p_participant_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_validator_uid uuid;
  v_participant public.election_participants%ROWTYPE;
  v_election_status text;
BEGIN
  v_validator_uid := (SELECT auth.uid());
  IF v_validator_uid IS NULL OR NOT (SELECT private.is_active_validator()) THEN
    RAISE EXCEPTION 'Access denied: only an active VALIDATOR can verify participants'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_participant
    FROM public.election_participants ep
   WHERE ep.id = p_participant_id
     FOR UPDATE;

  IF v_participant.id IS NULL THEN
    RAISE EXCEPTION 'Participant % not found', p_participant_id
      USING ERRCODE = 'P0002';
  END IF;

  SELECT e.status
    INTO v_election_status
    FROM public.elections e
   WHERE e.id = v_participant.election_id;

  IF v_election_status IS DISTINCT FROM 'OPEN' THEN
    RAISE EXCEPTION 'Cannot validate participant: election period is % (must be OPEN)',
      COALESCE(v_election_status, 'UNKNOWN')
      USING ERRCODE = 'P0001';
  END IF;

  IF v_participant.voted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Participant has already voted and cannot be re-validated'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_participant.validation_status = 'VALIDATED' THEN
    RAISE EXCEPTION 'Participant is already VALIDATED (validated at %)',
      v_participant.validated_at
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.election_participants
     SET validation_status = 'VALIDATED',
         validated_at = now(),
         validated_by = v_validator_uid
   WHERE id = p_participant_id
   RETURNING * INTO v_participant;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, election_id, action, target_type, target_id, reason, metadata
  )
  VALUES (
    v_validator_uid,
    'VALIDATOR',
    v_participant.election_id,
    'VALIDATE_PARTICIPANT',
    'election_participants',
    v_participant.id::text,
    NULL,
    jsonb_build_object(
      'nim', v_participant.nim,
      'email_normalized', v_participant.email_normalized,
      'validated_at', v_participant.validated_at
    )
  );

  RETURN jsonb_build_object(
    'id', v_participant.id,
    'election_id', v_participant.election_id,
    'email_normalized', v_participant.email_normalized,
    'nim', v_participant.nim,
    'display_name', v_participant.display_name,
    'validation_status', v_participant.validation_status,
    'validated_at', v_participant.validated_at,
    'validated_by', v_participant.validated_by,
    'voter_status', 'VALIDATED'
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.validate_participant(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_participant(uuid) TO authenticated, service_role, postgres;

-- ----------------------------------------------------------------------------
-- 6. Atomic Ballot Submission (`public.cast_vote`)
--    PRD Sections 7.3 VOT-FR-05..09, 10.7, 11.1, 11.2:
--    - Single trusted database entry point for writing ballots & selections
--    - Resolves voter identity strictly from auth.uid()
--    - Locks participant row FOR UPDATE to block concurrent double-voting
--    - Verifies election is OPEN, participant is VALIDATED, voted_at IS NULL
--    - Verifies p_selections contains EXACTLY 1 valid active candidate for
--      EVERY active position in the election period
--    - Inserts 1 anonymous ballot + N ballot_selections + sets voted_at = now()
--      in one atomic transaction
--    - Never returns ballot_id or candidate selections in response
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cast_vote(
  p_election_id uuid,
  p_selections jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_voter_uid uuid;
  v_election public.elections%ROWTYPE;
  v_participant public.election_participants%ROWTYPE;
  v_active_position_count integer;
  v_payload_count integer;
  v_distinct_position_count integer;
  v_valid_match_count integer;
  v_ballot_id uuid;
BEGIN
  v_voter_uid := (SELECT auth.uid());
  IF v_voter_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to cast a vote'
      USING ERRCODE = '42501';
  END IF;

  IF p_election_id IS NULL THEN
    RAISE EXCEPTION 'Target election_id is required'
      USING ERRCODE = '22023';
  END IF;

  IF p_selections IS NULL OR jsonb_typeof(p_selections) <> 'array' THEN
    RAISE EXCEPTION 'Ballot selections must be a valid JSON array of {position_id, candidate_id} objects'
      USING ERRCODE = '22023';
  END IF;

  -- Step 1: Verify election exists and is currently OPEN
  SELECT *
    INTO v_election
    FROM public.elections e
   WHERE e.id = p_election_id;

  IF v_election.id IS NULL THEN
    RAISE EXCEPTION 'Election period % not found', p_election_id
      USING ERRCODE = 'P0002';
  END IF;

  IF v_election.status <> 'OPEN' THEN
    RAISE EXCEPTION 'Pemungutan suara ditolak karena periode pemilihan berstatus % (harus OPEN)',
      v_election.status
      USING ERRCODE = 'P0001';
  END IF;

  -- Step 2 & 3: Locate and lock participant row FOR UPDATE (blocks parallel double-vote requests)
  SELECT *
    INTO v_participant
    FROM public.election_participants ep
   WHERE ep.election_id = p_election_id
     AND ep.auth_user_id = v_voter_uid
     FOR UPDATE;

  IF v_participant.id IS NULL THEN
    RAISE EXCEPTION 'Anda belum terdaftar sebagai partisipan pada periode pemilihan ini.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Step 4: Verify participant is VALIDATED
  IF v_participant.validation_status <> 'VALIDATED' OR v_participant.validated_at IS NULL THEN
    RAISE EXCEPTION 'Status Anda masih PENDING. Silakan temui panitia Validator di TPS terlebih dahulu.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Step 5: Verify participant has not already voted
  IF v_participant.voted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Anda sudah menggunakan hak pilih pada periode pemilihan ini.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Step 6: Validate completeness and uniqueness of selections against active positions
  SELECT count(*)
    INTO v_active_position_count
    FROM public.election_positions ep
   WHERE ep.election_id = p_election_id
     AND ep.is_active = true;

  IF v_active_position_count < 1 THEN
    RAISE EXCEPTION 'Tidak ada jabatan pemilihan aktif pada periode ini.'
      USING ERRCODE = 'P0001';
  END IF;

  v_payload_count := jsonb_array_length(p_selections);
  IF v_payload_count <> v_active_position_count THEN
    RAISE EXCEPTION 'Surat suara tidak lengkap: wajib memilih tepat 1 kandidat untuk seluruh % jabatan aktif (diterima % pilihan).',
      v_active_position_count, v_payload_count
      USING ERRCODE = 'P0001';
  END IF;

  -- Verify every selection element has non-null UUIDs and distinct position_ids
  SELECT count(DISTINCT (item ->> 'position_id')::uuid)
    INTO v_distinct_position_count
    FROM jsonb_array_elements(p_selections) AS item
   WHERE (item ->> 'position_id') IS NOT NULL
     AND (item ->> 'candidate_id') IS NOT NULL;

  IF v_distinct_position_count <> v_active_position_count THEN
    RAISE EXCEPTION 'Format pilihan tidak sah atau terdapat jabatan yang dipilih lebih dari satu kali.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Step 7: Verify every (position_id, candidate_id) pair belongs to an active position
  -- and an active candidate in THIS election period
  SELECT count(*)
    INTO v_valid_match_count
    FROM jsonb_array_elements(p_selections) AS item
    JOIN public.election_positions ep
      ON ep.id = (item ->> 'position_id')::uuid
     AND ep.election_id = p_election_id
     AND ep.is_active = true
    JOIN public.candidates c
      ON c.id = (item ->> 'candidate_id')::uuid
     AND c.position_id = ep.id
     AND c.election_id = p_election_id
     AND c.is_active = true;

  IF v_valid_match_count <> v_active_position_count THEN
    RAISE EXCEPTION 'Terdapat pilihan kandidat atau jabatan yang tidak sah untuk periode pemilihan ini.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Step 8 & 9: Authorize ballot write trigger for this transaction only, then insert ballot & selections
  PERFORM set_config('sora.in_cast_vote_rpc', 'true', true);

  INSERT INTO public.ballots (id, election_id)
  VALUES (gen_random_uuid(), p_election_id)
  RETURNING id INTO v_ballot_id;

  INSERT INTO public.ballot_selections (ballot_id, election_id, position_id, candidate_id)
  SELECT
    v_ballot_id,
    p_election_id,
    (item ->> 'position_id')::uuid,
    (item ->> 'candidate_id')::uuid
  FROM jsonb_array_elements(p_selections) AS item;

  PERFORM set_config('sora.in_cast_vote_rpc', 'false', true);

  -- Step 10: Mark participant as voted in the exact same transaction
  UPDATE public.election_participants
     SET voted_at = now()
   WHERE id = v_participant.id
   RETURNING * INTO v_participant;

  -- PRD Section 11.2: Never return ballot_id or chosen candidates!
  RETURN jsonb_build_object(
    'status', 'OK',
    'election_id', p_election_id,
    'participant_id', v_participant.id,
    'voter_status', 'VOTED',
    'voted_at', v_participant.voted_at
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cast_vote(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cast_vote(uuid, jsonb) TO authenticated, service_role, postgres;

-- ----------------------------------------------------------------------------
-- 7. Participation Statistics (`public.get_election_participation_stats`)
--    PRD Section 9.3 ADM-FR-06:
--    Available to active ADMIN (and active VALIDATOR for TPS summary).
--    Returns aggregate participant counts ONLY — zero candidate vote counts!
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_election_participation_stats(
  p_election_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_election public.elections%ROWTYPE;
  v_total integer;
  v_pending integer;
  v_validated_unvoted integer;
  v_voted integer;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT (SELECT private.is_active_staff()) THEN
    RAISE EXCEPTION 'Access denied: only active staff (ADMIN or VALIDATOR) can view participation statistics'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_election
    FROM public.elections e
   WHERE e.id = p_election_id;

  IF v_election.id IS NULL THEN
    RAISE EXCEPTION 'Election % not found', p_election_id
      USING ERRCODE = 'P0002';
  END IF;

  SELECT
    count(*),
    count(*) FILTER (WHERE ep.validation_status = 'PENDING' AND ep.voted_at IS NULL),
    count(*) FILTER (WHERE ep.validation_status = 'VALIDATED' AND ep.voted_at IS NULL),
    count(*) FILTER (WHERE ep.voted_at IS NOT NULL)
  INTO
    v_total,
    v_pending,
    v_validated_unvoted,
    v_voted
  FROM public.election_participants ep
  WHERE ep.election_id = p_election_id;

  RETURN jsonb_build_object(
    'election_id', v_election.id,
    'election_name', v_election.name,
    'period_key', v_election.period_key,
    'election_status', v_election.status,
    'total_participants', COALESCE(v_total, 0),
    'pending_count', COALESCE(v_pending, 0),
    'validated_unvoted_count', COALESCE(v_validated_unvoted, 0),
    'voted_count', COALESCE(v_voted, 0)
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_election_participation_stats(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_election_participation_stats(uuid) TO authenticated, service_role, postgres;

-- ----------------------------------------------------------------------------
-- 8. Aggregate Election Results (`public.get_election_results`)
--    PRD Sections 9.3 ADM-FR-08, 11.3, EC-20:
--    - Callable ONLY by an active ADMIN
--    - Strictly REJECTED if election status is DRAFT or OPEN
--    - Computes aggregate tally per position and candidate from ballot_selections
--      without touching election_participants identity rows
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_election_results(
  p_election_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_election public.elections%ROWTYPE;
  v_total_ballots integer;
  v_positions jsonb;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT (SELECT private.is_active_admin()) THEN
    RAISE EXCEPTION 'Access denied: only an active ADMIN can view election results'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_election
    FROM public.elections e
   WHERE e.id = p_election_id;

  IF v_election.id IS NULL THEN
    RAISE EXCEPTION 'Election % not found', p_election_id
      USING ERRCODE = 'P0002';
  END IF;

  IF v_election.status NOT IN ('CLOSED', 'LOCKED') THEN
    RAISE EXCEPTION 'Rekapitulasi suara kandidat belum tersedia karena periode masih berstatus % (hanya tersedia setelah CLOSED atau LOCKED)',
      v_election.status
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*)
    INTO v_total_ballots
    FROM public.ballots b
   WHERE b.election_id = p_election_id;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'position_id', pos_summary.position_id,
        'position_name', pos_summary.position_name,
        'display_order', pos_summary.display_order,
        'total_position_votes', pos_summary.total_position_votes,
        'candidates', pos_summary.candidates_json
      )
      ORDER BY pos_summary.display_order ASC
    ),
    '[]'::jsonb
  )
  INTO v_positions
  FROM (
    SELECT
      ep.id AS position_id,
      ep.name AS position_name,
      ep.display_order,
      (
        SELECT count(*)
          FROM public.ballot_selections bs_pos
         WHERE bs_pos.election_id = p_election_id
           AND bs_pos.position_id = ep.id
      ) AS total_position_votes,
      (
        SELECT COALESCE(
          jsonb_agg(
            jsonb_build_object(
              'candidate_id', c.id,
              'candidate_number', c.candidate_number,
              'candidate_name', c.name,
              'vote_count', (
                SELECT count(*)
                  FROM public.ballot_selections bs
                 WHERE bs.election_id = p_election_id
                   AND bs.position_id = ep.id
                   AND bs.candidate_id = c.id
              )
            )
            ORDER BY c.candidate_number ASC NULLS LAST, c.name ASC
          ),
          '[]'::jsonb
        )
        FROM public.candidates c
        WHERE c.election_id = p_election_id
          AND c.position_id = ep.id
          AND c.is_active = true
      ) AS candidates_json
    FROM public.election_positions ep
    WHERE ep.election_id = p_election_id
      AND ep.is_active = true
  ) AS pos_summary;

  RETURN jsonb_build_object(
    'election_id', v_election.id,
    'election_name', v_election.name,
    'period_key', v_election.period_key,
    'status', v_election.status,
    'closed_at', v_election.closed_at,
    'locked_at', v_election.locked_at,
    'total_ballots', COALESCE(v_total_ballots, 0),
    'positions', v_positions
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_election_results(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_election_results(uuid) TO authenticated, service_role, postgres;

-- ----------------------------------------------------------------------------
-- 9. Separated & Formula-Sanitized CSV Exports
--    (`public.export_election_results_csv` & `public.export_participants_csv`)
--    PRD Section 9.3 ADM-FR-09 & ADM-FR-10:
--    - Only callable by active ADMIN
--    - Results CSV is strictly aggregate (no voter identity/ballot IDs) and
--      only available when election is CLOSED or LOCKED
--    - Participants CSV is strictly administrative participation status (no
--      candidate selections)
--    - Both sanitize user-supplied text via private.csv_safe_cell() and record
--      an audit log entry.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.export_election_results_csv(
  p_election_id uuid
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_uid uuid;
  v_election public.elections%ROWTYPE;
  v_csv text;
  v_rows text;
BEGIN
  v_actor_uid := (SELECT auth.uid());
  IF v_actor_uid IS NULL OR NOT (SELECT private.is_active_admin()) THEN
    RAISE EXCEPTION 'Access denied: only an active ADMIN can export election results CSV'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_election
    FROM public.elections e
   WHERE e.id = p_election_id;

  IF v_election.id IS NULL THEN
    RAISE EXCEPTION 'Election % not found', p_election_id
      USING ERRCODE = 'P0002';
  END IF;

  IF v_election.status NOT IN ('CLOSED', 'LOCKED') THEN
    RAISE EXCEPTION 'Ekspor CSV hasil ditolak karena periode masih berstatus % (hanya tersedia setelah CLOSED atau LOCKED)',
      v_election.status
      USING ERRCODE = 'P0001';
  END IF;

  v_csv := '"period_key","election_name","election_status","position_order","position_name","candidate_number","candidate_name","vote_count","position_total_votes"';

  SELECT string_agg(
    concat_ws(
      ',',
      private.csv_safe_cell(v_election.period_key),
      private.csv_safe_cell(v_election.name),
      private.csv_safe_cell(v_election.status),
      ep.display_order::text,
      private.csv_safe_cell(ep.name),
      COALESCE(c.candidate_number::text, '""'),
      private.csv_safe_cell(c.name),
      COALESCE(cand_tally.vote_count, 0)::text,
      COALESCE(pos_tally.total_votes, 0)::text
    ),
    chr(10)
    ORDER BY ep.display_order ASC, c.candidate_number ASC NULLS LAST, c.name ASC
  )
  INTO v_rows
  FROM public.election_positions ep
  JOIN public.candidates c
    ON c.position_id = ep.id
   AND c.election_id = ep.election_id
   AND c.is_active = true
  LEFT JOIN (
    SELECT bs.position_id, bs.candidate_id, count(*) AS vote_count
      FROM public.ballot_selections bs
     WHERE bs.election_id = p_election_id
     GROUP BY bs.position_id, bs.candidate_id
  ) cand_tally
    ON cand_tally.position_id = ep.id
   AND cand_tally.candidate_id = c.id
  LEFT JOIN (
    SELECT bs.position_id, count(*) AS total_votes
      FROM public.ballot_selections bs
     WHERE bs.election_id = p_election_id
     GROUP BY bs.position_id
  ) pos_tally
    ON pos_tally.position_id = ep.id
  WHERE ep.election_id = p_election_id
    AND ep.is_active = true;

  IF v_rows IS NOT NULL AND v_rows <> '' THEN
    v_csv := v_csv || chr(10) || v_rows;
  END IF;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, election_id, action, target_type, target_id, reason, metadata
  )
  VALUES (
    v_actor_uid,
    'ADMIN',
    v_election.id,
    'EXPORT_RESULTS_CSV',
    'elections',
    v_election.id::text,
    NULL,
    jsonb_build_object('export_type', 'AGGREGATE_RESULTS', 'election_status', v_election.status)
  );

  RETURN v_csv;
END;
$$;

CREATE OR REPLACE FUNCTION public.export_participants_csv(
  p_election_id uuid
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_uid uuid;
  v_election public.elections%ROWTYPE;
  v_csv text;
  v_rows text;
BEGIN
  v_actor_uid := (SELECT auth.uid());
  IF v_actor_uid IS NULL OR NOT (SELECT private.is_active_admin()) THEN
    RAISE EXCEPTION 'Access denied: only an active ADMIN can export participants CSV'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_election
    FROM public.elections e
   WHERE e.id = p_election_id;

  IF v_election.id IS NULL THEN
    RAISE EXCEPTION 'Election % not found', p_election_id
      USING ERRCODE = 'P0002';
  END IF;

  v_csv := '"period_key","nim","email_normalized","display_name","validation_status","voter_status","validated_at","voted_at"';

  SELECT string_agg(
    concat_ws(
      ',',
      private.csv_safe_cell(v_election.period_key),
      private.csv_safe_cell(ep.nim),
      private.csv_safe_cell(ep.email_normalized),
      private.csv_safe_cell(COALESCE(ep.display_name, '')),
      private.csv_safe_cell(ep.validation_status),
      private.csv_safe_cell(
        CASE
          WHEN ep.voted_at IS NOT NULL THEN 'VOTED'
          WHEN ep.validation_status = 'VALIDATED' THEN 'VALIDATED'
          ELSE 'PENDING'
        END
      ),
      private.csv_safe_cell(COALESCE(ep.validated_at::text, '')),
      private.csv_safe_cell(COALESCE(ep.voted_at::text, ''))
    ),
    chr(10)
    ORDER BY ep.nim ASC, ep.email_normalized ASC
  )
  INTO v_rows
  FROM public.election_participants ep
  WHERE ep.election_id = p_election_id;

  IF v_rows IS NOT NULL AND v_rows <> '' THEN
    v_csv := v_csv || chr(10) || v_rows;
  END IF;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, election_id, action, target_type, target_id, reason, metadata
  )
  VALUES (
    v_actor_uid,
    'ADMIN',
    v_election.id,
    'EXPORT_PARTICIPANTS_CSV',
    'elections',
    v_election.id::text,
    NULL,
    jsonb_build_object('export_type', 'PARTICIPATION_ADMIN', 'election_status', v_election.status)
  );

  RETURN v_csv;
END;
$$;

REVOKE EXECUTE ON FUNCTION
  public.export_election_results_csv(uuid),
  public.export_participants_csv(uuid)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  public.export_election_results_csv(uuid),
  public.export_participants_csv(uuid)
TO authenticated, service_role, postgres;
