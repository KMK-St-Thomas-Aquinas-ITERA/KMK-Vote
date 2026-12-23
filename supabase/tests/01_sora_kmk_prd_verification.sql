-- ============================================================================
-- Automated PRD Verification Test Suite for SORA KMK Database
-- Covers: PRD v1.2 Sections 5–17 and Edge Cases EC-01 through EC-22
-- ============================================================================

\set ON_ERROR_STOP on

DO $$
DECLARE
  v_admin_id uuid := '11111111-1111-4111-8111-111111111111';
  v_admin2_id uuid := '11111111-1111-4111-8111-111111111112';
  v_validator_id uuid := '22222222-2222-4222-8222-222222222221';
  v_validator_inactive_id uuid := '22222222-2222-4222-8222-222222222222';
  v_voter1_id uuid := '33333333-3333-4333-8333-333333333331';
  v_voter2_id uuid := '33333333-3333-4333-8333-333333333332';
  v_voter3_id uuid := '33333333-3333-4333-8333-333333333333';
  v_invalid_domain_id uuid := '44444444-4444-4444-8444-444444444441';
  v_invalid_nim_id uuid := '44444444-4444-4444-8444-444444444442';

  v_election1_id uuid;
  v_election2_id uuid;
  v_pos_kahim_id uuid;
  v_pos_senator_id uuid;
  v_cand_kahim_1 uuid;
  v_cand_kahim_2 uuid;
  v_cand_senator_1 uuid;
  v_cand_senator_2 uuid;

  v_pos2_kahim_id uuid;
  v_cand2_kahim_1 uuid;

  v_res jsonb;
  v_voter1_participant_id uuid;
  v_voter2_participant_id uuid;
  v_voter3_participant_id uuid;
  v_csv_results text;
  v_csv_participants text;
  v_count integer;
  v_caught boolean;
BEGIN
  RAISE NOTICE '=== [TEST 01] Checking Schema & Structural Requirements (PRD Section 10) ===';

  -- Clean existing test data if re-running on a seeded DB
  PERFORM set_config('session_replication_role', 'replica', true);
  TRUNCATE TABLE
    public.ballot_selections,
    public.ballots,
    public.candidates,
    public.election_positions,
    public.election_participants,
    public.audit_logs,
    public.elections,
    public.staff_access
  CASCADE;
  DELETE FROM storage.objects WHERE bucket_id = 'candidate-photos';
  DELETE FROM auth.users
   WHERE email IN (
     'admin.kmk@student.itera.ac.id',
     'admin2.kmk@student.itera.ac.id',
     'validator.tps1@student.itera.ac.id',
     'validator.nonaktif@student.itera.ac.id',
     'mario.123140023@student.itera.ac.id',
     'theresia.124140088@student.itera.ac.id',
     'yohanes.125140011@student.itera.ac.id',
     'bukan.itera.123140023@gmail.com',
     'format.salah.12345@student.itera.ac.id'
   );
  PERFORM set_config('session_replication_role', 'origin', true);

  -- 1.1 Verify all 8 core tables exist and have RLS enabled
  SELECT count(*)
    INTO v_count
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public'
     AND c.relname IN (
       'elections',
       'staff_access',
       'election_participants',
       'election_positions',
       'candidates',
       'ballots',
       'ballot_selections',
       'audit_logs'
     )
     AND c.relrowsecurity = true;

  IF v_count <> 8 THEN
    RAISE EXCEPTION 'Expected 8 core tables in public with RLS enabled, found %', v_count;
  END IF;

  -- 1.2 Verify election_participants has NO login timestamps (PRD Section 5.3 & 10.4)
  SELECT count(*)
    INTO v_count
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name = 'election_participants'
     AND column_name IN ('first_login_at', 'last_login_at', 'login_at', 'created_at', 'updated_at');

  IF v_count <> 0 THEN
    RAISE EXCEPTION 'election_participants must not have login timestamp columns, found %', v_count;
  END IF;

  -- 1.3 Verify ballots and ballot_selections have NO voter identity or timestamp columns (PRD Section 10.7)
  SELECT count(*)
    INTO v_count
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name IN ('ballots', 'ballot_selections')
     AND column_name IN (
       'auth_user_id',
       'user_id',
       'participant_id',
       'email',
       'email_normalized',
       'nim',
       'validated_by',
       'created_at',
       'updated_at',
       'voted_at',
       'submitted_at'
     );

  IF v_count <> 0 THEN
    RAISE EXCEPTION 'ballots / ballot_selections must not contain voter identity or timestamp columns, found %', v_count;
  END IF;

  -- 1.4 Verify Realtime publication contains election_participants & elections, NOT ballots
  SELECT count(*)
    INTO v_count
    FROM pg_publication_tables
   WHERE pubname = 'supabase_realtime'
     AND schemaname = 'public'
     AND tablename IN ('ballots', 'ballot_selections');

  IF v_count <> 0 THEN
    RAISE EXCEPTION 'ballots / ballot_selections must never be exposed in supabase_realtime publication';
  END IF;

  SELECT count(*)
    INTO v_count
    FROM pg_publication_tables
   WHERE pubname = 'supabase_realtime'
     AND schemaname = 'public'
     AND tablename = 'election_participants';

  IF v_count <> 1 THEN
    RAISE EXCEPTION 'election_participants must be registered in supabase_realtime publication';
  END IF;

  -- 1.5 Verify candidate-photos storage bucket exists
  SELECT count(*)
    INTO v_count
    FROM storage.buckets
   WHERE id = 'candidate-photos'
     AND public = true;

  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Storage bucket candidate-photos (public=true) must exist';
  END IF;

  RAISE NOTICE '=== [TEST 02] Email Normalization & 9-Digit NIM Extraction (EC-01, EC-02) ===';

  IF private.extract_itera_nim('  MARIO.123140023@student.itera.ac.id ') IS DISTINCT FROM '123140023' THEN
    RAISE EXCEPTION 'Failed to extract NIM from valid mixed-case ITERA email';
  END IF;

  IF private.extract_itera_nim('maria.agnes.122140099@student.itera.ac.id') IS DISTINCT FROM '122140099' THEN
    RAISE EXCEPTION 'Failed to extract NIM after last dot before @';
  END IF;

  IF private.extract_itera_nim('mario.123140023@gmail.com') IS NOT NULL
     OR private.extract_itera_nim('mario.123140023@fake.student.itera.ac.id') IS NOT NULL
     OR private.extract_itera_nim('mario.12345@student.itera.ac.id') IS NOT NULL
     OR private.extract_itera_nim('mario.1234567890@student.itera.ac.id') IS NOT NULL
     OR private.extract_itera_nim('.123140023@student.itera.ac.id') IS NOT NULL THEN
    RAISE EXCEPTION 'extract_itera_nim accepted an invalid email or NIM pattern';
  END IF;

  RAISE NOTICE '=== [TEST 03] Seed Simulated Auth Users & Bootstrap First Admin (ADM-FR-01, ADM-FR-05) ===';

  INSERT INTO auth.users (id, email, raw_user_meta_data)
  VALUES
    (v_admin_id, 'admin.kmk@student.itera.ac.id', '{"full_name": "Admin Utama KMK"}'::jsonb),
    (v_admin2_id, 'admin2.kmk@student.itera.ac.id', '{"full_name": "Admin Kedua KMK"}'::jsonb),
    (v_validator_id, 'validator.tps1@student.itera.ac.id', '{"full_name": "Validator TPS 1"}'::jsonb),
    (v_validator_inactive_id, 'validator.nonaktif@student.itera.ac.id', '{"full_name": "Validator Nonaktif"}'::jsonb),
    (v_voter1_id, 'mario.123140023@student.itera.ac.id', '{"full_name": "Mario Sitepu"}'::jsonb),
    (v_voter2_id, 'theresia.124140088@student.itera.ac.id', '{"full_name": "Theresia Putri"}'::jsonb),
    (v_voter3_id, 'yohanes.125140011@student.itera.ac.id', '{"full_name": "Yohanes Pratama"}'::jsonb),
    (v_invalid_domain_id, 'bukan.itera.123140023@gmail.com', '{"full_name": "User Luar"}'::jsonb),
    (v_invalid_nim_id, 'format.salah.12345@student.itera.ac.id', '{"full_name": "NIMLimaDigit"}'::jsonb)
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        raw_user_meta_data = EXCLUDED.raw_user_meta_data;

  -- Bootstrap first admin
  v_res := public.bootstrap_first_admin('admin.kmk@student.itera.ac.id');
  IF (v_res ->> 'role') IS DISTINCT FROM 'ADMIN' THEN
    RAISE EXCEPTION 'bootstrap_first_admin failed: %', v_res;
  END IF;

  -- Second bootstrap attempt must fail once an active ADMIN exists
  v_caught := false;
  BEGIN
    PERFORM public.bootstrap_first_admin('hacker@student.itera.ac.id');
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Second bootstrap_first_admin call should have been rejected';
  END IF;

  -- Simulate Admin session
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_admin_id::text,
    'email', 'admin.kmk@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  -- Protection: cannot deactivate the last active ADMIN
  v_caught := false;
  BEGIN
    PERFORM public.manage_staff_access('admin.kmk@student.itera.ac.id', 'ADMIN', false, 'Self lockout attempt');
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Deactivating the last active ADMIN must be rejected';
  END IF;

  -- Admin registers active Validator and inactive Validator
  PERFORM public.manage_staff_access('validator.tps1@student.itera.ac.id', 'VALIDATOR', true, 'Panitia TPS 1');
  PERFORM public.manage_staff_access('validator.nonaktif@student.itera.ac.id', 'VALIDATOR', false, 'Dinonaktifkan');

  -- Non-admin (Voter 1) cannot call manage_staff_access
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_voter1_id::text,
    'email', 'mario.123140023@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  v_caught := false;
  BEGIN
    PERFORM public.manage_staff_access('mario.123140023@student.itera.ac.id', 'ADMIN', true, 'Privilege escalation attempt');
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Voter privilege escalation via manage_staff_access must be rejected';
  END IF;

  RAISE NOTICE '=== [TEST 04] DRAFT Election Setup, Readiness Checks & Storage Policies (EC-03, EC-12, EC-13, EC-14) ===';

  -- Switch to Admin
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_admin_id::text,
    'email', 'admin.kmk@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  INSERT INTO public.elections (name, period_key, status, created_by)
  VALUES ('Pemira KMK ITERA 2026/2027', '2026/2027', 'DRAFT', v_admin_id)
  RETURNING id INTO v_election1_id;

  INSERT INTO public.elections (name, period_key, status, created_by)
  VALUES ('Pemira KMK ITERA 2027/2028', '2027/2028', 'DRAFT', v_admin_id)
  RETURNING id INTO v_election2_id;

  -- EC-03 & EC-12: Voter login while election is DRAFT must NOT create participant record
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_voter1_id::text,
    'email', 'mario.123140023@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  v_res := public.register_or_get_participant('Mario Sitepu');
  IF (v_res ->> 'status') IS DISTINCT FROM 'NO_OPEN_ELECTION' THEN
    RAISE EXCEPTION 'Expected NO_OPEN_ELECTION when all elections are DRAFT, got %', v_res;
  END IF;

  SELECT count(*) INTO v_count FROM public.election_participants;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'No participant rows may be created during DRAFT';
  END IF;

  -- Switch back to Admin
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_admin_id::text,
    'email', 'admin.kmk@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  -- Readiness failure 1: Cannot open election with 0 positions (PRD Section 9.4)
  v_caught := false;
  BEGIN
    PERFORM public.open_election(v_election1_id, 'Attempt open without positions');
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Opening election with 0 positions must be rejected';
  END IF;

  -- Create 2 positions for election 1
  INSERT INTO public.election_positions (election_id, name, display_order, is_active, created_by)
  VALUES (v_election1_id, 'Ketua Umum KMK', 1, true, v_admin_id)
  RETURNING id INTO v_pos_kahim_id;

  INSERT INTO public.election_positions (election_id, name, display_order, is_active, created_by)
  VALUES (v_election1_id, 'Senator KMK', 2, true, v_admin_id)
  RETURNING id INTO v_pos_senator_id;

  -- Add candidates only to Ketua Umum first
  -- Notice candidate 2 name starts with '=CMD' to test CSV formula sanitization later!
  INSERT INTO public.candidates (
    election_id, position_id, candidate_number, name, photo_path,
    profile, vision, mission, work_program, is_active, created_by
  )
  VALUES
    (
      v_election1_id, v_pos_kahim_id, 1, 'Benediktus Raka',
      v_election1_id::text || '/kahim-1.jpg',
      'Angkatan 2023', 'KMK Bersatu', 'Pelayanan kasih', 'Kaderisasi', true, v_admin_id
    )
  RETURNING id INTO v_cand_kahim_1;

  INSERT INTO public.candidates (
    election_id, position_id, candidate_number, name, photo_path,
    profile, vision, mission, work_program, is_active, created_by
  )
  VALUES
    (
      v_election1_id, v_pos_kahim_id, 2, '=CMD("calc") Fransiskus Dio',
      v_election1_id::text || '/kahim-2.jpg',
      'Angkatan 2023', 'KMK Bertumbuh', 'Inklusif', 'Sinergi alumni', true, v_admin_id
    )
  RETURNING id INTO v_cand_kahim_2;

  -- Readiness failure 2: Senator KMK has 0 candidates (PRD Section 9.4)
  v_caught := false;
  BEGIN
    PERFORM public.open_election(v_election1_id, 'Attempt open with empty position');
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Opening election when an active position has 0 candidates must be rejected';
  END IF;

  -- Add candidates to Senator KMK
  INSERT INTO public.candidates (
    election_id, position_id, candidate_number, name, photo_path,
    profile, vision, mission, work_program, is_active, created_by
  )
  VALUES
    (
      v_election1_id, v_pos_senator_id, 1, 'Klara Stella',
      v_election1_id::text || '/senator-1.jpg',
      'Angkatan 2024', 'Aspirasi Tajam', 'Transparansi', 'Forum aspirasi', true, v_admin_id
    )
  RETURNING id INTO v_cand_senator_1;

  INSERT INTO public.candidates (
    election_id, position_id, candidate_number, name, photo_path,
    profile, vision, mission, work_program, is_active, created_by
  )
  VALUES
    (
      v_election1_id, v_pos_senator_id, 2, 'Gregorius Aldo',
      v_election1_id::text || '/senator-2.jpg',
      'Angkatan 2024', 'Suara Anggota', 'Kolaborasi', 'Jaring aspirasi', true, v_admin_id
    )
  RETURNING id INTO v_cand_senator_2;

  -- Also configure 1 position & 1 candidate in election 2 (for single-OPEN test & multi-period test)
  INSERT INTO public.election_positions (election_id, name, display_order, is_active, created_by)
  VALUES (v_election2_id, 'Ketua Umum KMK 2027', 1, true, v_admin_id)
  RETURNING id INTO v_pos2_kahim_id;

  INSERT INTO public.candidates (
    election_id, position_id, candidate_number, name, is_active, created_by
  )
  VALUES (v_election2_id, v_pos2_kahim_id, 1, 'Kandidat Masa Depan', true, v_admin_id)
  RETURNING id INTO v_cand2_kahim_1;

  -- Storage upload during DRAFT must succeed for active ADMIN
  IF NOT private.can_mutate_candidate_photo(v_election1_id::text || '/kahim-1.jpg') THEN
    RAISE EXCEPTION 'Admin should be permitted to upload candidate photo while election is DRAFT';
  END IF;

  INSERT INTO storage.objects (bucket_id, name, owner)
  VALUES ('candidate-photos', v_election1_id::text || '/kahim-1.jpg', v_admin_id);

  -- Now open Election 1 (DRAFT -> OPEN)
  v_res := public.open_election(v_election1_id, 'Pembukaan Pemira 2026/2027');
  IF (v_res ->> 'status') IS DISTINCT FROM 'OPEN' THEN
    RAISE EXCEPTION 'Failed to open ready election: %', v_res;
  END IF;

  -- EC-13: Attempting to open Election 2 while Election 1 is OPEN must fail
  v_caught := false;
  BEGIN
    PERFORM public.open_election(v_election2_id, 'Attempt second simultaneous OPEN election');
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Opening a second election while another is OPEN must be rejected (EC-13)';
  END IF;

  -- EC-14: Modifying candidate or position while Election 1 is OPEN must fail
  v_caught := false;
  BEGIN
    UPDATE public.candidates SET name = 'Illegal Rename' WHERE id = v_cand_kahim_1;
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Updating candidate after OPEN must be rejected (EC-14)';
  END IF;

  v_caught := false;
  BEGIN
    INSERT INTO public.election_positions (election_id, name, display_order)
    VALUES (v_election1_id, 'Jabatan Susulan', 3);
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Adding position after OPEN must be rejected (EC-14)';
  END IF;

  -- EC-14: Storage photo mutation while Election 1 is OPEN must be rejected
  IF private.can_mutate_candidate_photo(v_election1_id::text || '/kahim-1.jpg') THEN
    RAISE EXCEPTION 'Storage photo mutation must be rejected once election is OPEN (EC-14)';
  END IF;

  RAISE NOTICE '=== [TEST 05] Voter Registration, Domain/NIM Gate & Idempotent Login (EC-01, EC-02, EC-04, EC-05, EC-22) ===';

  -- EC-01: Non-ITERA domain user rejected
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_invalid_domain_id::text,
    'email', 'bukan.itera.123140023@gmail.com',
    'role', 'authenticated'
  )::text, true);

  v_caught := false;
  BEGIN
    PERFORM public.register_or_get_participant('User Luar');
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Non-ITERA email must be rejected by register_or_get_participant (EC-01)';
  END IF;

  -- EC-02: Invalid 5-digit NIM email rejected
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_invalid_nim_id::text,
    'email', 'format.salah.12345@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  v_caught := false;
  BEGIN
    PERFORM public.register_or_get_participant('NIMLimaDigit');
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Invalid NIM email must be rejected by register_or_get_participant (EC-02)';
  END IF;

  -- EC-04: Valid Voter 1 logs in during OPEN
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_voter1_id::text,
    'email', 'mario.123140023@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  v_res := public.register_or_get_participant('Mario Sitepu');
  v_voter1_participant_id := (v_res -> 'participant' ->> 'id')::uuid;

  IF (v_res -> 'participant' ->> 'nim') IS DISTINCT FROM '123140023'
     OR (v_res -> 'participant' ->> 'voter_status') IS DISTINCT FROM 'PENDING' THEN
    RAISE EXCEPTION 'Unexpected participant state on initial OPEN login: %', v_res;
  END IF;

  -- EC-05: Repeated login returns exact same participant record
  v_res := public.register_or_get_participant('Mario Sitepu');
  IF (v_res -> 'participant' ->> 'id')::uuid IS DISTINCT FROM v_voter1_participant_id THEN
    RAISE EXCEPTION 'Repeated login must reuse the existing participant record (EC-05)';
  END IF;

  -- Register Voter 2 and Voter 3 as well
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_voter2_id::text,
    'email', 'theresia.124140088@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);
  v_res := public.register_or_get_participant('Theresia Putri');
  v_voter2_participant_id := (v_res -> 'participant' ->> 'id')::uuid;

  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_voter3_id::text,
    'email', 'yohanes.125140011@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);
  v_res := public.register_or_get_participant('Yohanes Pratama');
  v_voter3_participant_id := (v_res -> 'participant' ->> 'id')::uuid;

  -- EC-22: Account conflict (same auth_user_id attempting a different email in the same election)
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_voter1_id::text,
    'email', 'konflik.999999999@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  v_caught := false;
  BEGIN
    PERFORM public.register_or_get_participant('Mario Konflik');
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Conflicting email for existing auth_user_id in same election must be rejected (EC-22)';
  END IF;

  RAISE NOTICE '=== [TEST 06] Validator Role Gate & Physical Verification (EC-07, EC-08, EC-18) ===';

  -- Voter 1 cannot validate anyone
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_voter1_id::text,
    'email', 'mario.123140023@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  v_caught := false;
  BEGIN
    PERFORM public.validate_participant(v_voter1_participant_id);
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Voter must not be able to validate participants';
  END IF;

  -- EC-18: Inactive Validator cannot validate anyone
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_validator_inactive_id::text,
    'email', 'validator.nonaktif@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  v_caught := false;
  BEGIN
    PERFORM public.validate_participant(v_voter1_participant_id);
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Inactive validator must be denied access to validate_participant (EC-18)';
  END IF;

  -- Active Validator validates Voter 1 and Voter 2 (Voter 3 remains PENDING)
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_validator_id::text,
    'email', 'validator.tps1@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  v_res := public.validate_participant(v_voter1_participant_id);
  IF (v_res ->> 'validation_status') IS DISTINCT FROM 'VALIDATED'
     OR (v_res ->> 'validated_by')::uuid IS DISTINCT FROM v_validator_id THEN
    RAISE EXCEPTION 'Validation of Voter 1 failed: %', v_res;
  END IF;

  PERFORM public.validate_participant(v_voter2_participant_id);

  -- Re-login by Voter 1 preserves VALIDATED status (EC-05)
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_voter1_id::text,
    'email', 'mario.123140023@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  v_res := public.register_or_get_participant('Mario Sitepu');
  IF (v_res -> 'participant' ->> 'voter_status') IS DISTINCT FROM 'VALIDATED' THEN
    RAISE EXCEPTION 'Re-login after validation must preserve VALIDATED status, got %', v_res;
  END IF;

  RAISE NOTICE '=== [TEST 07] Atomic Voting, Validation Checks & Double-Vote Prevention (EC-09, EC-10, EC-16, EC-17) ===';

  -- Direct insert into ballots outside cast_vote() must fail even for superuser/trigger guard
  v_caught := false;
  BEGIN
    INSERT INTO public.ballots (election_id) VALUES (v_election1_id);
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Direct INSERT into public.ballots outside cast_vote() must be blocked';
  END IF;

  -- PENDING Voter 3 cannot cast a vote (VOT-FR-05)
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_voter3_id::text,
    'email', 'yohanes.125140011@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  v_caught := false;
  BEGIN
    PERFORM public.cast_vote(
      v_election1_id,
      jsonb_build_array(
        jsonb_build_object('position_id', v_pos_kahim_id, 'candidate_id', v_cand_kahim_1),
        jsonb_build_object('position_id', v_pos_senator_id, 'candidate_id', v_cand_senator_1)
      )
    );
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'PENDING participant must not be allowed to cast vote';
  END IF;

  -- Switch to VALIDATED Voter 1
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_voter1_id::text,
    'email', 'mario.123140023@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  -- EC-17: Incomplete ballot (missing Senator position) must fail atomically
  v_caught := false;
  BEGIN
    PERFORM public.cast_vote(
      v_election1_id,
      jsonb_build_array(
        jsonb_build_object('position_id', v_pos_kahim_id, 'candidate_id', v_cand_kahim_1)
      )
    );
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Incomplete ballot missing an active position must be rejected (EC-17)';
  END IF;

  -- Duplicate position in payload must fail atomically
  v_caught := false;
  BEGIN
    PERFORM public.cast_vote(
      v_election1_id,
      jsonb_build_array(
        jsonb_build_object('position_id', v_pos_kahim_id, 'candidate_id', v_cand_kahim_1),
        jsonb_build_object('position_id', v_pos_kahim_id, 'candidate_id', v_cand_kahim_2)
      )
    );
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Ballot with duplicate position_id must be rejected';
  END IF;

  -- EC-16: Mismatched candidate (Senator candidate submitted for Kahim position) must fail
  v_caught := false;
  BEGIN
    PERFORM public.cast_vote(
      v_election1_id,
      jsonb_build_array(
        jsonb_build_object('position_id', v_pos_kahim_id, 'candidate_id', v_cand_senator_1),
        jsonb_build_object('position_id', v_pos_senator_id, 'candidate_id', v_cand_senator_1)
      )
    );
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Ballot with candidate from wrong position must be rejected (EC-16)';
  END IF;

  -- EC-16: Candidate from another election period must fail
  v_caught := false;
  BEGIN
    PERFORM public.cast_vote(
      v_election1_id,
      jsonb_build_array(
        jsonb_build_object('position_id', v_pos_kahim_id, 'candidate_id', v_cand2_kahim_1),
        jsonb_build_object('position_id', v_pos_senator_id, 'candidate_id', v_cand_senator_1)
      )
    );
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Ballot with candidate from another election period must be rejected (EC-16)';
  END IF;

  -- Verify 0 ballots exist and Voter 1 voted_at is still NULL after failed attempts
  SELECT count(*) INTO v_count FROM public.ballots WHERE election_id = v_election1_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Failed cast_vote attempts must leave 0 ballots';
  END IF;

  -- Valid vote submission by Voter 1 (Kahim 1, Senator 2)
  v_res := public.cast_vote(
    v_election1_id,
    jsonb_build_array(
      jsonb_build_object('position_id', v_pos_kahim_id, 'candidate_id', v_cand_kahim_1),
      jsonb_build_object('position_id', v_pos_senator_id, 'candidate_id', v_cand_senator_2)
    )
  );

  IF (v_res ->> 'voter_status') IS DISTINCT FROM 'VOTED'
     OR (v_res ? 'selections')
     OR (v_res ? 'ballot_id') THEN
    RAISE EXCEPTION 'cast_vote response must confirm VOTED without leaking ballot_id or selections: %', v_res;
  END IF;

  -- EC-09: Second vote attempt by Voter 1 in the same period must be rejected
  v_caught := false;
  BEGIN
    PERFORM public.cast_vote(
      v_election1_id,
      jsonb_build_array(
        jsonb_build_object('position_id', v_pos_kahim_id, 'candidate_id', v_cand_kahim_2),
        jsonb_build_object('position_id', v_pos_senator_id, 'candidate_id', v_cand_senator_1)
      )
    );
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Second vote submission in same election must be rejected (EC-09)';
  END IF;

  -- Re-login by Voter 1 shows VOTED (VOT-FR-09)
  v_res := public.register_or_get_participant('Mario Sitepu');
  IF (v_res -> 'participant' ->> 'voter_status') IS DISTINCT FROM 'VOTED' THEN
    RAISE EXCEPTION 'Re-login after voting must return VOTED status, got %', v_res;
  END IF;

  -- Valid vote submission by Voter 2 (Kahim 1, Senator 1)
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_voter2_id::text,
    'email', 'theresia.124140088@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  PERFORM public.cast_vote(
    v_election1_id,
    jsonb_build_array(
      jsonb_build_object('position_id', v_pos_kahim_id, 'candidate_id', v_cand_kahim_1),
      jsonb_build_object('position_id', v_pos_senator_id, 'candidate_id', v_cand_senator_1)
    )
  );

  RAISE NOTICE '=== [TEST 08] Participation Stats during OPEN, Tally Block, Closing, Recap, CSV & Locking (EC-06, EC-15, EC-20, EC-21) ===';

  -- Switch to Admin
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_admin_id::text,
    'email', 'admin.kmk@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  -- ADM-FR-06: Participation stats during OPEN
  v_res := public.get_election_participation_stats(v_election1_id);
  IF (v_res ->> 'total_participants')::integer <> 3
     OR (v_res ->> 'pending_count')::integer <> 1
     OR (v_res ->> 'validated_unvoted_count')::integer <> 0
     OR (v_res ->> 'voted_count')::integer <> 2 THEN
    RAISE EXCEPTION 'Unexpected participation stats: %', v_res;
  END IF;

  -- EC-20: Admin requesting candidate results while election is OPEN must be rejected!
  v_caught := false;
  BEGIN
    PERFORM public.get_election_results(v_election1_id);
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'get_election_results must be rejected while election is OPEN (EC-20)';
  END IF;

  v_caught := false;
  BEGIN
    PERFORM public.export_election_results_csv(v_election1_id);
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'export_election_results_csv must be rejected while election is OPEN (EC-20)';
  END IF;

  -- Cannot lock directly from OPEN without closing first (PRD Section 9.5)
  v_caught := false;
  BEGIN
    PERFORM public.lock_election(v_election1_id, 'Attempt lock from OPEN');
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Locking an OPEN election without closing first must be rejected';
  END IF;

  -- Close Election 1 (OPEN -> CLOSED)
  v_res := public.close_election(v_election1_id, 'Penutupan Pemira 2026/2027');
  IF (v_res ->> 'status') IS DISTINCT FROM 'CLOSED' THEN
    RAISE EXCEPTION 'Failed to close election: %', v_res;
  END IF;

  -- EC-06: After CLOSED, Validator cannot validate PENDING Voter 3
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_validator_id::text,
    'email', 'validator.tps1@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  v_caught := false;
  BEGIN
    PERFORM public.validate_participant(v_voter3_participant_id);
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Validation must be rejected once election is CLOSED (EC-06)';
  END IF;

  -- Switch to Admin to inspect aggregate results after CLOSED (ADM-FR-08)
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_admin_id::text,
    'email', 'admin.kmk@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  v_res := public.get_election_results(v_election1_id);
  IF (v_res ->> 'total_ballots')::integer <> 2 THEN
    RAISE EXCEPTION 'Expected 2 total_ballots in recap, got %', v_res;
  END IF;

  -- Export aggregate results CSV & administrative participants CSV (ADM-FR-09)
  v_csv_results := public.export_election_results_csv(v_election1_id);
  v_csv_participants := public.export_participants_csv(v_election1_id);

  -- Verify CSV separation & formula injection protection
  IF position('123140023' IN v_csv_results) > 0
     OR position('mario.123140023@student.itera.ac.id' IN v_csv_results) > 0 THEN
    RAISE EXCEPTION 'Results CSV must never contain voter NIM or email';
  END IF;

  IF position('''=CMD' IN v_csv_results) = 0 THEN
    RAISE EXCEPTION 'Results CSV must sanitize formula cells starting with = (got: %)', v_csv_results;
  END IF;

  IF position('Benediktus Raka' IN v_csv_participants) > 0 THEN
    RAISE EXCEPTION 'Participants CSV must never contain candidate selections';
  END IF;

  -- Lock Election 1 (CLOSED -> LOCKED)
  v_res := public.lock_election(v_election1_id, 'Penguncian Arsip Pemira 2026/2027');
  IF (v_res ->> 'status') IS DISTINCT FROM 'LOCKED' THEN
    RAISE EXCEPTION 'Failed to lock election: %', v_res;
  END IF;

  -- EC-15: Any mutation on LOCKED election is rejected
  v_caught := false;
  BEGIN
    UPDATE public.elections SET name = 'Ubah Nama Arsip' WHERE id = v_election1_id;
  EXCEPTION WHEN OTHERS THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Updating LOCKED election must be rejected (EC-15)';
  END IF;

  -- Reading results on LOCKED election still works for Admin
  v_res := public.get_election_results(v_election1_id);
  IF (v_res ->> 'total_ballots')::integer <> 2 THEN
    RAISE EXCEPTION 'Reading aggregate results on LOCKED election must succeed';
  END IF;

  RAISE NOTICE '=== [TEST 09] Multi-Period Independence (PRD Section 6.4) ===';

  -- Open Election 2 (2027/2028) now that Election 1 is LOCKED
  v_res := public.open_election(v_election2_id, 'Pembukaan Pemira 2027/2028');
  IF (v_res ->> 'status') IS DISTINCT FROM 'OPEN' THEN
    RAISE EXCEPTION 'Failed to open Election 2 after Election 1 was LOCKED: %', v_res;
  END IF;

  -- Voter 1 (who already VOTED in Election 1) logs into Election 2 and starts fresh as PENDING!
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_voter1_id::text,
    'email', 'mario.123140023@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  v_res := public.register_or_get_participant('Mario Sitepu');
  IF (v_res -> 'participant' ->> 'election_id')::uuid IS DISTINCT FROM v_election2_id
     OR (v_res -> 'participant' ->> 'voter_status') IS DISTINCT FROM 'PENDING' THEN
    RAISE EXCEPTION 'Voter 1 in new election period must start fresh as PENDING, got %', v_res;
  END IF;

  RAISE NOTICE '=== [TEST 10] Non-Superuser RLS & Table Privilege Verification (anon, Voter, Validator, Admin) ===';
END;
$$;

-- Test 10A: Role `anon` must be denied access to all 8 application tables
DO $$
DECLARE
  v_tbl text;
  v_caught boolean;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'elections',
    'staff_access',
    'election_participants',
    'election_positions',
    'candidates',
    'ballots',
    'ballot_selections',
    'audit_logs'
  ]
  LOOP
    v_caught := false;
    BEGIN
      EXECUTE 'SET LOCAL ROLE anon';
      EXECUTE format('SELECT count(*) FROM public.%I', v_tbl);
    EXCEPTION WHEN insufficient_privilege THEN
      v_caught := true;
    END;
    EXECUTE 'RESET ROLE';
    IF NOT v_caught THEN
      RAISE EXCEPTION 'Role anon must be denied SELECT on public.%', v_tbl;
    END IF;
  END LOOP;
  RAISE NOTICE '  -> [10A PASS] Role anon denied on all 8 public tables';
END;
$$;

-- Test 10B: Role `authenticated` as Voter 1 sees ONLY their own participant records & zero ballots
DO $$
DECLARE
  v_voter1_id uuid := '33333333-3333-4333-8333-333333333331';
  v_count integer;
  v_other_count integer;
  v_caught boolean;
BEGIN
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_voter1_id::text,
    'email', 'mario.123140023@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  SET LOCAL ROLE authenticated;

  -- Voter 1 has 2 participant rows (1 in election 1, 1 in election 2) and must see 0 rows belonging to Voter 2 or Voter 3
  SELECT count(*), count(*) FILTER (WHERE auth_user_id <> v_voter1_id)
    INTO v_count, v_other_count
    FROM public.election_participants;

  IF v_count <> 2 OR v_other_count <> 0 THEN
    RESET ROLE;
    RAISE EXCEPTION 'Voter RLS isolation failed on election_participants: total=%, other=%', v_count, v_other_count;
  END IF;

  -- Voter sees 0 audit logs and 0 staff_access rows
  SELECT count(*) INTO v_count FROM public.audit_logs;
  IF v_count <> 0 THEN
    RESET ROLE;
    RAISE EXCEPTION 'Voter must see 0 audit_logs rows, saw %', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.staff_access;
  IF v_count <> 0 THEN
    RESET ROLE;
    RAISE EXCEPTION 'Voter must see 0 staff_access rows, saw %', v_count;
  END IF;

  -- Voter cannot SELECT from ballots or ballot_selections
  v_caught := false;
  BEGIN
    PERFORM count(*) FROM public.ballots;
  EXCEPTION WHEN insufficient_privilege THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RESET ROLE;
    RAISE EXCEPTION 'Voter must not have direct SELECT on public.ballots';
  END IF;

  RESET ROLE;
  RAISE NOTICE '  -> [10B PASS] Voter RLS isolation verified under role authenticated';
END;
$$;

-- Test 10C: Role `authenticated` as active Validator sees all participants, own audit logs, and zero ballots
DO $$
DECLARE
  v_validator_id uuid := '22222222-2222-4222-8222-222222222221';
  v_count integer;
  v_caught boolean;
BEGIN
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_validator_id::text,
    'email', 'validator.tps1@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  SET LOCAL ROLE authenticated;

  -- Validator sees all 4 participant rows across periods
  SELECT count(*) INTO v_count FROM public.election_participants;
  IF v_count <> 4 THEN
    RESET ROLE;
    RAISE EXCEPTION 'Active Validator should see all 4 participant records, saw %', v_count;
  END IF;

  -- Validator sees only their own audit log entries (2 validations)
  SELECT count(*) INTO v_count FROM public.audit_logs WHERE actor_auth_user_id <> v_validator_id;
  IF v_count <> 0 THEN
    RESET ROLE;
    RAISE EXCEPTION 'Validator must not see audit_logs of other actors';
  END IF;

  -- Validator cannot SELECT from ballots
  v_caught := false;
  BEGIN
    PERFORM count(*) FROM public.ballot_selections;
  EXCEPTION WHEN insufficient_privilege THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RESET ROLE;
    RAISE EXCEPTION 'Validator must not have direct SELECT on public.ballot_selections';
  END IF;

  RESET ROLE;
  RAISE NOTICE '  -> [10C PASS] Validator RLS permissions verified under role authenticated';
END;
$$;

-- Test 10D: Role `authenticated` as active Admin sees all administrative tables but still cannot read raw ballots directly
DO $$
DECLARE
  v_admin_id uuid := '11111111-1111-4111-8111-111111111111';
  v_count integer;
  v_caught boolean;
BEGIN
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_admin_id::text,
    'email', 'admin.kmk@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO v_count FROM public.staff_access;
  IF v_count <> 3 THEN
    RESET ROLE;
    RAISE EXCEPTION 'Admin should see all 3 staff_access rows, saw %', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.audit_logs;
  IF v_count < 8 THEN
    RESET ROLE;
    RAISE EXCEPTION 'Admin should see all audit_logs rows, saw %', v_count;
  END IF;

  -- Even Admin under role authenticated cannot SELECT raw rows from public.ballots directly
  v_caught := false;
  BEGIN
    PERFORM count(*) FROM public.ballots;
  EXCEPTION WHEN insufficient_privilege THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RESET ROLE;
    RAISE EXCEPTION 'Even Admin must not have direct SELECT on raw public.ballots table';
  END IF;

  RESET ROLE;
  RAISE NOTICE '  -> [10D PASS] Admin RLS & raw ballot isolation verified under role authenticated';
  RAISE NOTICE '=== ALL SORA KMK PRD v1.2 DATABASE VERIFICATION TESTS (01 - 10) PASSED! ===';
END;
$$;
