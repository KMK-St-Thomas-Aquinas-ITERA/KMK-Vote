-- ============================================================================
-- Verification Test 03: SORA KMK v2.0 Migration 06
-- Covers: update_dpt_voter, delete_dpt_voter, by_study_program turnout
-- ============================================================================

DO $$
DECLARE
  v_admin_uid uuid := gen_random_uuid();
  v_val_uid uuid := gen_random_uuid();
  v_voter_uid uuid := gen_random_uuid();
  v_election_id uuid;
  v_pos_id uuid;
  v_cand_id uuid;
  v_dpt_unvoted uuid;
  v_dpt_voted uuid;
  v_dpt_delete uuid;
  v_dpt_val uuid;
  v_res jsonb;
  v_stats jsonb;
  v_err_caught boolean;
  v_audit_count integer;
BEGIN
  -- Setup auth users
  INSERT INTO auth.users (id, email, raw_user_meta_data)
  VALUES
    (v_admin_uid, 'admin.m06@student.itera.ac.id', '{}'::jsonb),
    (v_val_uid, 'val.m06@student.itera.ac.id', '{}'::jsonb),
    (v_voter_uid, 'voter.123140001@student.itera.ac.id', '{}'::jsonb);

  -- Setup staff
  INSERT INTO public.staff_access (email_normalized, role, is_active)
  VALUES
    ('admin.m06@student.itera.ac.id', 'ADMIN', true),
    ('val.m06@student.itera.ac.id', 'VALIDATOR', true)
  ON CONFLICT (email_normalized) DO UPDATE SET role = EXCLUDED.role, is_active = true;

  -- Create DRAFT election
  INSERT INTO public.elections (name, period_key, status, created_by)
  VALUES ('Pemilu Uji M06', '2028/2029-M06', 'DRAFT', v_admin_uid)
  RETURNING id INTO v_election_id;

  INSERT INTO public.election_positions (election_id, name, display_order, is_active, created_by)
  VALUES (v_election_id, 'Ketua M06', 1, true, v_admin_uid)
  RETURNING id INTO v_pos_id;

  INSERT INTO public.candidates (election_id, position_id, candidate_number, name, is_active, created_by)
  VALUES (v_election_id, v_pos_id, 1, 'Kandidat A', true, v_admin_uid)
  RETURNING id INTO v_cand_id;

  -- Switch to ADMIN context
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid::text, 'email', 'admin.m06@student.itera.ac.id', 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_admin_uid::text, true);

  -- Insert DPT rows via add_dpt_voter
  v_res := public.add_dpt_voter(v_election_id, '123140001', 'Pemilih Satu', 'FTI', 'Teknik Informatika', 'L', 2023, NULL);
  v_dpt_voted := (v_res ->> 'id')::uuid;

  v_res := public.add_dpt_voter(v_election_id, '123140002', 'Pemilih Dua Awal', 'FTI', 'Teknik Elektro', 'P', 2023, NULL);
  v_dpt_unvoted := (v_res ->> 'id')::uuid;

  v_res := public.add_dpt_voter(v_election_id, '123140003', 'Baris Salah Impor', 'FS', 'Fisika', 'L', 2022, NULL);
  v_dpt_delete := (v_res ->> 'id')::uuid;

  -- 1. delete_dpt_voter works during DRAFT for unvoted row
  v_res := public.delete_dpt_voter(v_dpt_delete, 'Duplikat/salah impor');
  ASSERT (v_res ->> 'status') = 'OK', 'delete_dpt_voter should succeed in DRAFT';
  ASSERT NOT EXISTS (SELECT 1 FROM public.election_dpt WHERE id = v_dpt_delete), 'Deleted row should be gone';

  SELECT count(*) INTO v_audit_count
    FROM public.audit_logs
   WHERE action = 'DELETE_DPT_VOTER' AND target_id = v_dpt_delete::text;
  ASSERT v_audit_count = 1, 'DELETE_DPT_VOTER must be logged in audit_logs';

  -- 2. update_dpt_voter works during DRAFT & logs before/after
  v_res := public.update_dpt_voter(v_dpt_unvoted, 'Pemilih Dua Revisi', 'FTI', 'Teknik Informatika', 'P', 2023, 'Revisi prodi', 'Salah prodi di impor awal');
  ASSERT (v_res ->> 'full_name') = 'Pemilih Dua Revisi', 'full_name should be updated';
  ASSERT (v_res ->> 'study_program') = 'Teknik Informatika', 'study_program should be updated';
  ASSERT (v_res ->> 'nim') = '123140002', 'nim must remain unchanged';

  SELECT count(*) INTO v_audit_count
    FROM public.audit_logs
   WHERE action = 'UPDATE_DPT_VOTER'
     AND target_id = v_dpt_unvoted::text
     AND metadata -> 'before' ->> 'study_program' = 'Teknik Elektro'
     AND metadata -> 'after' ->> 'study_program' = 'Teknik Informatika';
  ASSERT v_audit_count = 1, 'UPDATE_DPT_VOTER must log before/after in audit_logs';

  -- 3. VALIDATOR cannot call update_dpt_voter or delete_dpt_voter
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_val_uid::text, 'email', 'val.m06@student.itera.ac.id', 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_val_uid::text, true);

  v_err_caught := false;
  BEGIN
    PERFORM public.update_dpt_voter(v_dpt_unvoted, 'Coba Ubah', 'FTI', 'Teknik Informatika', 'P', 2023, NULL, 'Unauthorized');
  EXCEPTION WHEN insufficient_privilege THEN
    v_err_caught := true;
  END;
  ASSERT v_err_caught, 'VALIDATOR must be denied update_dpt_voter';

  v_err_caught := false;
  BEGIN
    PERFORM public.delete_dpt_voter(v_dpt_unvoted, 'Unauthorized');
  EXCEPTION WHEN insufficient_privilege THEN
    v_err_caught := true;
  END;
  ASSERT v_err_caught, 'VALIDATOR must be denied delete_dpt_voter';

  -- Validator adds susulan row (mandatory notes)
  v_res := public.add_dpt_voter(v_election_id, '123140004', 'Susulan Val', 'FTIK', 'Arsitektur', 'P', 2024, 'Cek KTM OK');
  v_dpt_val := (v_res ->> 'id')::uuid;

  -- Back to ADMIN: preserve validator notes even if NULL passed
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid::text, 'email', 'admin.m06@student.itera.ac.id', 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_admin_uid::text, true);

  v_res := public.update_dpt_voter(v_dpt_val, 'Susulan Val Edit', 'FTIK', 'Arsitektur', 'P', 2024, NULL, 'Rapikan kapitalisasi nama');
  ASSERT (v_res ->> 'notes') = 'Cek KTM OK', 'VALIDATOR_ADDED notes must be preserved if NULL passed';

  -- Open election (ensure no other election is OPEN first inside test transaction)
  UPDATE public.elections SET status = 'CLOSED', closed_at = now(), closed_by = v_admin_uid WHERE status = 'OPEN';
  PERFORM public.open_election(v_election_id, 'Buka M06');

  -- 4. delete_dpt_voter must be rejected once OPEN
  v_err_caught := false;
  BEGIN
    PERFORM public.delete_dpt_voter(v_dpt_unvoted, 'Coba hapus saat OPEN');
  EXCEPTION WHEN raise_exception THEN
    v_err_caught := true;
  END;
  ASSERT v_err_caught, 'delete_dpt_voter must fail when election is OPEN';

  -- 5. Voter 1 casts vote
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_voter_uid::text, 'email', 'voter.123140001@student.itera.ac.id', 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_voter_uid::text, true);

  PERFORM public.check_or_bind_dpt_voter('Pemilih Satu');
  PERFORM public.cast_vote(v_election_id, jsonb_build_array(jsonb_build_object('position_id', v_pos_id, 'candidate_id', v_cand_id)));

  -- 6. ADMIN cannot update already-voted row
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid::text, 'email', 'admin.m06@student.itera.ac.id', 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_admin_uid::text, true);

  v_err_caught := false;
  BEGIN
    PERFORM public.update_dpt_voter(v_dpt_voted, 'Coba Ubah Voted', 'FTI', 'Teknik Informatika', 'L', 2023, NULL, 'Should fail');
  EXCEPTION WHEN raise_exception THEN
    v_err_caught := true;
  END;
  ASSERT v_err_caught, 'update_dpt_voter must reject rows with voted_at IS NOT NULL';

  -- 7. Verify get_election_participation_stats includes by_study_program
  v_stats := public.get_election_participation_stats(v_election_id);
  ASSERT (v_stats ->> 'total_dpt')::integer = 3, 'Expected total_dpt = 3';
  ASSERT (v_stats ->> 'voted_count')::integer = 1, 'Expected voted_count = 1';
  ASSERT jsonb_typeof(v_stats -> 'by_study_program') = 'array', 'by_study_program must be a JSON array';
  ASSERT jsonb_array_length(v_stats -> 'by_study_program') = 2, 'Expected 2 study programs (Arsitektur, Teknik Informatika)';

  -- Teknik Informatika: 2 DPT, 1 voted => 50.00%
  ASSERT EXISTS (
    SELECT 1
      FROM jsonb_array_elements(v_stats -> 'by_study_program') item
     WHERE item ->> 'study_program' = 'Teknik Informatika'
       AND (item ->> 'total_dpt')::integer = 2
       AND (item ->> 'voted_count')::integer = 1
       AND (item ->> 'turnout_percent')::numeric = 50.00
  ), 'Teknik Informatika turnout should be 1/2 = 50.00%';

  -- Arsitektur: 1 DPT, 0 voted => 0.00%
  ASSERT EXISTS (
    SELECT 1
      FROM jsonb_array_elements(v_stats -> 'by_study_program') item
     WHERE item ->> 'study_program' = 'Arsitektur'
       AND (item ->> 'total_dpt')::integer = 1
       AND (item ->> 'voted_count')::integer = 0
       AND (item ->> 'turnout_percent')::numeric = 0.00
  ), 'Arsitektur turnout should be 0/1 = 0.00%';

  RAISE NOTICE 'ALL MIGRATION 06 ASSERTIONS PASSED!';
END $$;
