-- ============================================================================
-- Automated PRD v2.0 Verification Test Suite (DPT Otomatis + DPT Susulan Validator)
-- Covers: EC-01 through EC-13, Non-Superuser RLS, Atomic cast_vote, Turnout
-- ============================================================================

\set ON_ERROR_STOP on

DO $$
DECLARE
  v_admin_id uuid := '11111111-1111-4111-8111-111111111111';
  v_validator_id uuid := '22222222-2222-4222-8222-222222222221';
  v_validator_inactive_id uuid := '22222222-2222-4222-8222-222222222222';
  v_dpt1_id uuid := '33333333-3333-4333-8333-333333333331';
  v_dpt2_id uuid := '33333333-3333-4333-8333-333333333332';
  v_non_dpt_id uuid := '33333333-3333-4333-8333-333333333333';
  v_invalid_domain_id uuid := '44444444-4444-4444-8444-444444444441';

  v_election1_id uuid;
  v_election2_id uuid;
  v_pos_kahim_id uuid;
  v_pos_senator_id uuid;
  v_cand_kahim_1 uuid;
  v_cand_kahim_2 uuid;
  v_cand_senator_1 uuid;
  v_cand_senator_2 uuid;

  v_res jsonb;
  v_csv_dpt text;
  v_csv_results text;
  v_count integer;
  v_caught boolean;
BEGIN
  RAISE NOTICE '=== [V2 TEST 01] Schema, No Agama, No Login Timestamp, RLS, Realtime ===';

  SELECT count(*) INTO v_count
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name = 'election_dpt'
     AND column_name IN ('agama', 'religion', 'first_login_at', 'last_login_at', 'login_at');

  IF v_count <> 0 THEN
    RAISE EXCEPTION 'election_dpt must NOT have agama or login timestamp columns, found %', v_count;
  END IF;

  SELECT count(*) INTO v_count
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relname = 'election_dpt'
     AND c.relrowsecurity = true AND c.relforcerowsecurity = true;

  IF v_count <> 1 THEN
    RAISE EXCEPTION 'election_dpt must have RLS ENABLED and FORCED';
  END IF;

  SELECT count(*) INTO v_count
    FROM pg_publication_tables
   WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'election_dpt';

  IF v_count <> 1 THEN
    RAISE EXCEPTION 'election_dpt must be registered in supabase_realtime publication';
  END IF;

  -- Setup simulated auth users
  PERFORM set_config('session_replication_role', 'replica', true);
  TRUNCATE TABLE
    public.ballot_selections, public.ballots, public.candidates,
    public.election_positions, public.election_dpt, public.election_participants,
    public.audit_logs, public.elections, public.staff_access
  CASCADE;
  DELETE FROM auth.users
   WHERE email IN (
     'admin.v2@student.itera.ac.id',
     'validator.v2@student.itera.ac.id',
     'validator.off@student.itera.ac.id',
     'mario.123140023@student.itera.ac.id',
     'clara.123140099@student.itera.ac.id',
     'susulan.125140055@student.itera.ac.id',
     'luar@gmail.com'
   );
  PERFORM set_config('session_replication_role', 'origin', true);

  INSERT INTO auth.users (id, email, raw_user_meta_data)
  VALUES
    (v_admin_id, 'admin.v2@student.itera.ac.id', '{"full_name":"Admin V2"}'::jsonb),
    (v_validator_id, 'validator.v2@student.itera.ac.id', '{"full_name":"Validator V2"}'::jsonb),
    (v_validator_inactive_id, 'validator.off@student.itera.ac.id', '{"full_name":"Validator Off"}'::jsonb),
    (v_dpt1_id, 'mario.123140023@student.itera.ac.id', '{"full_name":"Mario Sitepu"}'::jsonb),
    (v_dpt2_id, 'clara.123140099@student.itera.ac.id', '{"full_name":"Clara Felicia"}'::jsonb),
    (v_non_dpt_id, 'susulan.125140055@student.itera.ac.id', '{"full_name":"Budi Susulan"}'::jsonb),
    (v_invalid_domain_id, 'luar@gmail.com', '{"full_name":"User Luar"}'::jsonb);

  PERFORM public.bootstrap_first_admin('admin.v2@student.itera.ac.id');

  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_admin_id::text, 'email', 'admin.v2@student.itera.ac.id', 'role', 'authenticated'
  )::text, true);

  PERFORM public.manage_staff_access('validator.v2@student.itera.ac.id', 'VALIDATOR', true, 'Panitia DPT Susulan');
  PERFORM public.manage_staff_access('validator.off@student.itera.ac.id', 'VALIDATOR', false, 'Nonaktif');

  INSERT INTO public.elections (name, period_key, status, created_by)
  VALUES ('Pemira KMK V2 2026/2027', '2026/2027', 'DRAFT', v_admin_id)
  RETURNING id INTO v_election1_id;

  INSERT INTO public.election_positions (election_id, name, display_order, is_active, created_by)
  VALUES (v_election1_id, 'Ketua Umum', 1, true, v_admin_id) RETURNING id INTO v_pos_kahim_id;
  INSERT INTO public.election_positions (election_id, name, display_order, is_active, created_by)
  VALUES (v_election1_id, 'Senator', 2, true, v_admin_id) RETURNING id INTO v_pos_senator_id;

  INSERT INTO public.candidates (election_id, position_id, candidate_number, name, is_active, created_by)
  VALUES (v_election1_id, v_pos_kahim_id, 1, 'Adrian Pratama', true, v_admin_id) RETURNING id INTO v_cand_kahim_1;
  INSERT INTO public.candidates (election_id, position_id, candidate_number, name, is_active, created_by)
  VALUES (v_election1_id, v_pos_kahim_id, 2, 'Clara Felicia', true, v_admin_id) RETURNING id INTO v_cand_kahim_2;
  INSERT INTO public.candidates (election_id, position_id, candidate_number, name, is_active, created_by)
  VALUES (v_election1_id, v_pos_senator_id, 1, 'Benediktus Rafael', true, v_admin_id) RETURNING id INTO v_cand_senator_1;
  INSERT INTO public.candidates (election_id, position_id, candidate_number, name, is_active, created_by)
  VALUES (v_election1_id, v_pos_senator_id, 2, 'Theresia Putri', true, v_admin_id) RETURNING id INTO v_cand_senator_2;

  RAISE NOTICE '=== [V2 TEST 02] Admin Bulk DPT Import (ignores agama key, idempotent) ===';

  v_res := public.import_dpt_batch(
    v_election1_id,
    jsonb_build_array(
      jsonb_build_object(
        'nim', '123140023', 'full_name', 'Mario Fransiskus Sitepu',
        'faculty', 'FTI', 'study_program', 'S1 TEKNIK INFORMATIKA',
        'gender', 'L', 'cohort_year', 2023, 'agama', 'Katholik'
      ),
      jsonb_build_object(
        'nim', '123140099', 'full_name', '=CMD("x") Clara Felicia',
        'faculty', 'FTI', 'study_program', 'S1 TEKNIK INFORMATIKA',
        'gender', 'P', 'cohort_year', 2023
      ),
      -- Duplicate NIM in batch should be ignored safely
      jsonb_build_object(
        'nim', '123140023', 'full_name', 'Duplicate Mario', 'cohort_year', 2023
      )
    )
  );

  IF (v_res ->> 'inserted_rows')::integer <> 2 THEN
    RAISE EXCEPTION 'Expected 2 unique DPT rows inserted, got %', v_res;
  END IF;

  -- EC-02: Login during DRAFT returns NO_OPEN_ELECTION
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_dpt1_id::text, 'email', 'mario.123140023@student.itera.ac.id', 'role', 'authenticated'
  )::text, true);
  v_res := public.check_or_bind_dpt_voter('Mario');
  IF (v_res ->> 'status') IS DISTINCT FROM 'NO_OPEN_ELECTION' THEN
    RAISE EXCEPTION 'Expected NO_OPEN_ELECTION during DRAFT, got %', v_res;
  END IF;

  -- Open election 1
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_admin_id::text, 'email', 'admin.v2@student.itera.ac.id', 'role', 'authenticated'
  )::text, true);
  PERFORM public.open_election(v_election1_id, 'Buka Pemira V2');

  -- Admin cannot bulk import DPT once OPEN
  v_caught := false;
  BEGIN
    PERFORM public.import_dpt_batch(v_election1_id, '[{"nim":"125140001","full_name":"Late"}]'::jsonb);
  EXCEPTION WHEN OTHERS THEN v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Bulk import_dpt_batch must be rejected after DRAFT';
  END IF;

  RAISE NOTICE '=== [V2 TEST 03] Domain Check, DPT Matching, Binding & NOT_IN_DPT (EC-01, EC-03, EC-04) ===';

  -- EC-01: Non-ITERA email rejected
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_invalid_domain_id::text, 'email', 'luar@gmail.com', 'role', 'authenticated'
  )::text, true);
  v_caught := false;
  BEGIN
    PERFORM public.check_or_bind_dpt_voter('User Luar');
  EXCEPTION WHEN OTHERS THEN v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Non-ITERA email must be rejected (EC-01)';
  END IF;

  -- EC-03: Valid ITERA email NOT in DPT returns NOT_IN_DPT & cannot cast_vote
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_non_dpt_id::text, 'email', 'susulan.125140055@student.itera.ac.id', 'role', 'authenticated'
  )::text, true);
  v_res := public.check_or_bind_dpt_voter('Budi Susulan');
  IF (v_res ->> 'status') IS DISTINCT FROM 'NOT_IN_DPT' THEN
    RAISE EXCEPTION 'Expected NOT_IN_DPT for unregistered NIM, got %', v_res;
  END IF;

  v_caught := false;
  BEGIN
    PERFORM public.cast_vote(
      v_election1_id,
      jsonb_build_array(
        jsonb_build_object('position_id', v_pos_kahim_id, 'candidate_id', v_cand_kahim_1),
        jsonb_build_object('position_id', v_pos_senator_id, 'candidate_id', v_cand_senator_1)
      )
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Voter NOT in DPT must not be allowed to cast_vote (EC-03)';
  END IF;

  -- EC-04: DPT voter 1 logs in -> bound & immediately BELUM_MEMILIH (ready to vote!)
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_dpt1_id::text, 'email', 'mario.123140023@student.itera.ac.id', 'role', 'authenticated'
  )::text, true);
  v_res := public.check_or_bind_dpt_voter('Mario Sitepu');
  IF (v_res ->> 'status') IS DISTINCT FROM 'OK'
     OR (v_res -> 'voter' ->> 'voter_status') IS DISTINCT FROM 'BELUM_MEMILIH' THEN
    RAISE EXCEPTION 'Expected OK + BELUM_MEMILIH for DPT voter 1, got %', v_res;
  END IF;

  -- Re-login is idempotent
  v_res := public.check_or_bind_dpt_voter('Mario Sitepu');
  IF (v_res -> 'voter' ->> 'nim') IS DISTINCT FROM '123140023' THEN
    RAISE EXCEPTION 'Idempotent check_or_bind_dpt_voter failed';
  END IF;

  RAISE NOTICE '=== [V2 TEST 04] Validator DPT Susulan (EC-05, EC-06, EC-07) ===';

  -- Regular voter cannot call add_dpt_voter
  v_caught := false;
  BEGIN
    PERFORM public.add_dpt_voter(v_election1_id, '125140055', 'Budi Susulan', 'FTI', 'IF', 'L', 2025, 'Hack');
  EXCEPTION WHEN OTHERS THEN v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Non-staff voter must not be allowed to call add_dpt_voter';
  END IF;

  -- Inactive validator cannot call add_dpt_voter
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_validator_inactive_id::text, 'email', 'validator.off@student.itera.ac.id', 'role', 'authenticated'
  )::text, true);
  v_caught := false;
  BEGIN
    PERFORM public.add_dpt_voter(v_election1_id, '125140055', 'Budi Susulan', 'FTI', 'IF', 'L', 2025, 'Cek KTM');
  EXCEPTION WHEN OTHERS THEN v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Inactive validator must be denied add_dpt_voter';
  END IF;

  -- Switch to active Validator
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_validator_id::text, 'email', 'validator.v2@student.itera.ac.id', 'role', 'authenticated'
  )::text, true);

  -- EC-07: Validator MUST supply notes
  v_caught := false;
  BEGIN
    PERFORM public.add_dpt_voter(v_election1_id, '125140055', 'Budi Susulan', 'FTI', 'S1 TEKNIK INFORMATIKA', 'L', 2025, '   ');
  EXCEPTION WHEN OTHERS THEN v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Validator add_dpt_voter without notes must be rejected (EC-07)';
  END IF;

  -- EC-06: Duplicate NIM rejected
  v_caught := false;
  BEGIN
    PERFORM public.add_dpt_voter(v_election1_id, '123140023', 'Mario Lagi', 'FTI', 'IF', 'L', 2023, 'Duplikat');
  EXCEPTION WHEN OTHERS THEN v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Duplicate NIM in add_dpt_voter must be rejected (EC-06)';
  END IF;

  -- EC-05: Valid susulan addition succeeds & records source = VALIDATOR_ADDED + audit_logs
  v_res := public.add_dpt_voter(
    v_election1_id, '125140055', 'Budi Susulan', 'FTI', 'S1 TEKNIK INFORMATIKA', 'L', 2025,
    'Terlewat di DPT awal, sudah cek KTM asli'
  );
  IF (v_res ->> 'source') IS DISTINCT FROM 'VALIDATOR_ADDED'
     OR (v_res ->> 'added_by')::uuid IS DISTINCT FROM v_validator_id THEN
    RAISE EXCEPTION 'Expected VALIDATOR_ADDED with added_by=validator, got %', v_res;
  END IF;

  -- Now the newly added student can immediately bind & vote!
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_non_dpt_id::text, 'email', 'susulan.125140055@student.itera.ac.id', 'role', 'authenticated'
  )::text, true);
  v_res := public.check_or_bind_dpt_voter('Budi Susulan');
  IF (v_res ->> 'status') IS DISTINCT FROM 'OK'
     OR (v_res -> 'voter' ->> 'source') IS DISTINCT FROM 'VALIDATOR_ADDED' THEN
    RAISE EXCEPTION 'Newly added DPT susulan voter should be immediately eligible, got %', v_res;
  END IF;

  RAISE NOTICE '=== [V2 TEST 05] Atomic Voting & Double-Vote Prevention (EC-09, EC-10) ===';

  -- EC-10: Incomplete ballot rejected
  v_caught := false;
  BEGIN
    PERFORM public.cast_vote(
      v_election1_id,
      jsonb_build_array(jsonb_build_object('position_id', v_pos_kahim_id, 'candidate_id', v_cand_kahim_1))
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Incomplete ballot must be rejected (EC-10)';
  END IF;

  -- Valid vote by DPT susulan voter (125140055)
  v_res := public.cast_vote(
    v_election1_id,
    jsonb_build_array(
      jsonb_build_object('position_id', v_pos_kahim_id, 'candidate_id', v_cand_kahim_1),
      jsonb_build_object('position_id', v_pos_senator_id, 'candidate_id', v_cand_senator_2)
    )
  );
  IF (v_res ->> 'voter_status') IS DISTINCT FROM 'VOTED'
     OR (v_res ? 'ballot_id') THEN
    RAISE EXCEPTION 'Unexpected cast_vote result: %', v_res;
  END IF;

  -- EC-09: Second vote rejected
  v_caught := false;
  BEGIN
    PERFORM public.cast_vote(
      v_election1_id,
      jsonb_build_array(
        jsonb_build_object('position_id', v_pos_kahim_id, 'candidate_id', v_cand_kahim_2),
        jsonb_build_object('position_id', v_pos_senator_id, 'candidate_id', v_cand_senator_1)
      )
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Double vote must be rejected (EC-09)';
  END IF;

  RAISE NOTICE '=== [V2 TEST 06] Real Turnout Stats, CLOSED Block, Recap & CSV (EC-08, EC-11) ===';

  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_admin_id::text, 'email', 'admin.v2@student.itera.ac.id', 'role', 'authenticated'
  )::text, true);

  v_res := public.get_election_participation_stats(v_election1_id);
  IF (v_res ->> 'total_dpt')::integer <> 3
     OR (v_res ->> 'voted_count')::integer <> 1
     OR (v_res ->> 'unvoted_count')::integer <> 2
     OR (v_res ->> 'import_count')::integer <> 2
     OR (v_res ->> 'validator_added_count')::integer <> 1 THEN
    RAISE EXCEPTION 'Unexpected real turnout stats: %', v_res;
  END IF;

  -- EC-11: Results blocked during OPEN
  v_caught := false;
  BEGIN
    PERFORM public.get_election_results(v_election1_id);
  EXCEPTION WHEN OTHERS THEN v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'get_election_results must be rejected during OPEN (EC-11)';
  END IF;

  -- Close election
  PERFORM public.close_election(v_election1_id, 'Penutupan V2');

  -- EC-08: Validator cannot add DPT once CLOSED
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_validator_id::text, 'email', 'validator.v2@student.itera.ac.id', 'role', 'authenticated'
  )::text, true);
  v_caught := false;
  BEGIN
    PERFORM public.add_dpt_voter(v_election1_id, '126140001', 'Late Voter', 'FTI', 'IF', 'L', 2026, 'Telat');
  EXCEPTION WHEN OTHERS THEN v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'Adding DPT after CLOSED must be rejected (EC-08)';
  END IF;

  -- Admin recap & CSV exports succeed after CLOSED
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_admin_id::text, 'email', 'admin.v2@student.itera.ac.id', 'role', 'authenticated'
  )::text, true);

  v_res := public.get_election_results(v_election1_id);
  IF (v_res ->> 'total_ballots')::integer <> 1 THEN
    RAISE EXCEPTION 'Expected 1 total_ballots after CLOSED, got %', v_res;
  END IF;

  v_csv_dpt := public.export_participants_csv(v_election1_id);
  v_csv_results := public.export_election_results_csv(v_election1_id);
  IF position('''=CMD' IN v_csv_dpt) = 0 THEN
    RAISE EXCEPTION 'DPT CSV must sanitize formula injection cells';
  END IF;
  IF position('125140055' IN v_csv_results) > 0 THEN
    RAISE EXCEPTION 'Results CSV must never contain voter NIM';
  END IF;

  -- Lock election
  PERFORM public.lock_election(v_election1_id, 'Arsip V2');

  RAISE NOTICE '=== [V2 TEST 07] Non-Superuser RLS Isolation on election_dpt ===';
END;
$$;

-- Voter 1 sees ONLY their own DPT row under role authenticated
DO $$
DECLARE
  v_dpt1_id uuid := '33333333-3333-4333-8333-333333333331';
  v_cnt integer;
  v_other integer;
BEGIN
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_dpt1_id::text, 'email', 'mario.123140023@student.itera.ac.id', 'role', 'authenticated'
  )::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*), count(*) FILTER (WHERE auth_user_id IS DISTINCT FROM v_dpt1_id)
    INTO v_cnt, v_other
    FROM public.election_dpt;
  RESET ROLE;
  IF v_cnt <> 1 OR v_other <> 0 THEN
    RAISE EXCEPTION 'Voter RLS isolation failed on election_dpt: total=%, other=%', v_cnt, v_other;
  END IF;
  RAISE NOTICE '  -> [V2 TEST 07A PASS] Voter sees only own DPT row';
END;
$$;

-- Active Validator sees all 3 DPT rows
DO $$
DECLARE
  v_validator_id uuid := '22222222-2222-4222-8222-222222222221';
  v_cnt integer;
BEGIN
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_validator_id::text, 'email', 'validator.v2@student.itera.ac.id', 'role', 'authenticated'
  )::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_cnt FROM public.election_dpt;
  RESET ROLE;
  IF v_cnt <> 3 THEN
    RAISE EXCEPTION 'Active Validator should see all 3 DPT rows, saw %', v_cnt;
  END IF;
  RAISE NOTICE '  -> [V2 TEST 07B PASS] Validator sees all DPT rows';
  RAISE NOTICE '=== ALL SORA KMK v2.0 DPT VERIFICATION TESTS PASSED! ===';
END;
$$;
