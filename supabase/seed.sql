-- ============================================================================
-- Seed Data (Simulation Only — No Real Voter or Real Ballot Data)
-- Product: SORA KMK — Sistem E-Voting Keluarga Mahasiswa Katolik ITERA
-- Reference: PRD SORA KMK v1.2 & Roadmap Section 1.5
-- ============================================================================
-- Sets up:
-- 1. Simulated Auth Users (1 Admin, 2 Validators, 4 ITERA Student Voters)
-- 2. Historical Period 2025/2026 walked through DRAFT -> OPEN -> Voting -> CLOSED -> LOCKED
-- 3. Active Preparation Period 2026/2027 in DRAFT with positions & candidates ready to open
-- ============================================================================

DO $$
DECLARE
  v_admin_id uuid := 'a0000000-0000-4000-8000-000000000001';
  v_val1_id  uuid := 'a0000000-0000-4000-8000-000000000002';
  v_val2_id  uuid := 'a0000000-0000-4000-8000-000000000003';
  v_vot1_id  uuid := 'b0000000-0000-4000-8000-000000000001';
  v_vot2_id  uuid := 'b0000000-0000-4000-8000-000000000002';
  v_vot3_id  uuid := 'b0000000-0000-4000-8000-000000000003';
  v_vot4_id  uuid := 'b0000000-0000-4000-8000-000000000004';

  v_elec_2025 uuid;
  v_pos_2025_kahim uuid;
  v_cand_2025_1 uuid;
  v_cand_2025_2 uuid;
  v_p1_2025 uuid;
  v_p2_2025 uuid;

  v_elec_2026 uuid;
  v_pos_2026_kahim uuid;
  v_pos_2026_senator uuid;
BEGIN
  -- Skip if seed elections already exist
  IF EXISTS (SELECT 1 FROM public.elections WHERE period_key IN ('2025/2026', '2026/2027')) THEN
    RAISE NOTICE 'Seed data already present; skipping seed.sql';
    RETURN;
  END IF;

  -- 1. Simulated Auth Users
  DELETE FROM auth.users
   WHERE email IN (
     'admin.sora@student.itera.ac.id',
     'validator1.sora@student.itera.ac.id',
     'validator2.sora@student.itera.ac.id',
     'mario.123140023@student.itera.ac.id',
     'maria.123140045@student.itera.ac.id',
     'yohanes.124140012@student.itera.ac.id',
     'agnes.124140078@student.itera.ac.id'
   )
   AND id NOT IN (v_admin_id, v_val1_id, v_val2_id, v_vot1_id, v_vot2_id, v_vot3_id, v_vot4_id);

  INSERT INTO auth.users (id, email, raw_user_meta_data)
  VALUES
    (v_admin_id, 'admin.sora@student.itera.ac.id', '{"full_name": "Admin Utama SORA KMK"}'::jsonb),
    (v_val1_id,  'validator1.sora@student.itera.ac.id', '{"full_name": "Petugas Validator Meja 1"}'::jsonb),
    (v_val2_id,  'validator2.sora@student.itera.ac.id', '{"full_name": "Petugas Validator Meja 2"}'::jsonb),
    (v_vot1_id,  'mario.123140023@student.itera.ac.id', '{"full_name": "Mario Sitepu"}'::jsonb),
    (v_vot2_id,  'maria.123140045@student.itera.ac.id', '{"full_name": "Maria Kristina"}'::jsonb),
    (v_vot3_id,  'yohanes.124140012@student.itera.ac.id', '{"full_name": "Yohanes Baptista"}'::jsonb),
    (v_vot4_id,  'agnes.124140078@student.itera.ac.id', '{"full_name": "Agnes Monica"}'::jsonb)
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        raw_user_meta_data = EXCLUDED.raw_user_meta_data;

  -- 2. Bootstrap First Admin & Register Validators
  IF NOT EXISTS (SELECT 1 FROM public.staff_access WHERE role = 'ADMIN' AND is_active = true) THEN
    PERFORM public.bootstrap_first_admin('admin.sora@student.itera.ac.id');
  END IF;

  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_admin_id::text,
    'email', 'admin.sora@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);

  PERFORM public.manage_staff_access('validator1.sora@student.itera.ac.id', 'VALIDATOR', true, 'Seed Validator TPS 1');
  PERFORM public.manage_staff_access('validator2.sora@student.itera.ac.id', 'VALIDATOR', true, 'Seed Validator TPS 2');

  -- 3. Historical Period 2025/2026 (Walked through DRAFT -> OPEN -> CLOSED -> LOCKED)
  INSERT INTO public.elections (name, period_key, status, created_by)
  VALUES ('Pemira KMK ITERA 2025/2026', '2025/2026', 'DRAFT', v_admin_id)
  RETURNING id INTO v_elec_2025;

  INSERT INTO public.election_positions (election_id, name, display_order, is_active, created_by)
  VALUES (v_elec_2025, 'Ketua Umum KMK', 1, true, v_admin_id)
  RETURNING id INTO v_pos_2025_kahim;

  INSERT INTO public.candidates (
    election_id, position_id, candidate_number, name, profile, vision, mission, work_program, is_active, created_by
  )
  VALUES
    (v_elec_2025, v_pos_2025_kahim, 1, 'Antonius Bagas (Simulasi 2025)', 'Teknik Informatika 2022', 'KMK Harmonis', 'Membangun kebersamaan', 'Misa Kampus & Retret', true, v_admin_id)
  RETURNING id INTO v_cand_2025_1;

  INSERT INTO public.candidates (
    election_id, position_id, candidate_number, name, profile, vision, mission, work_program, is_active, created_by
  )
  VALUES
    (v_elec_2025, v_pos_2025_kahim, 2, 'Bernadetta Sinta (Simulasi 2025)', 'Teknik Sipil 2022', 'KMK Melayani', 'Pelayanan aktif', 'Bakti Sosial KMK', true, v_admin_id)
  RETURNING id INTO v_cand_2025_2;

  PERFORM public.open_election(v_elec_2025, 'Simulasi pembukaan periode 2025/2026');

  -- Voters 1 & 2 participate in 2025/2026
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_vot1_id::text,
    'email', 'mario.123140023@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);
  v_p1_2025 := (public.register_or_get_participant('Mario Sitepu') -> 'participant' ->> 'id')::uuid;

  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_vot2_id::text,
    'email', 'maria.123140045@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);
  v_p2_2025 := (public.register_or_get_participant('Maria Kristina') -> 'participant' ->> 'id')::uuid;

  -- Validator 1 verifies both
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_val1_id::text,
    'email', 'validator1.sora@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);
  PERFORM public.validate_participant(v_p1_2025);
  PERFORM public.validate_participant(v_p2_2025);

  -- Voters 1 & 2 cast votes in 2025/2026
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_vot1_id::text,
    'email', 'mario.123140023@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);
  PERFORM public.cast_vote(
    v_elec_2025,
    jsonb_build_array(jsonb_build_object('position_id', v_pos_2025_kahim, 'candidate_id', v_cand_2025_1))
  );

  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_vot2_id::text,
    'email', 'maria.123140045@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);
  PERFORM public.cast_vote(
    v_elec_2025,
    jsonb_build_array(jsonb_build_object('position_id', v_pos_2025_kahim, 'candidate_id', v_cand_2025_2))
  );

  -- Admin closes and locks 2025/2026
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', v_admin_id::text,
    'email', 'admin.sora@student.itera.ac.id',
    'role', 'authenticated'
  )::text, true);
  PERFORM public.close_election(v_elec_2025, 'Penutupan periode historis 2025/2026');
  PERFORM public.lock_election(v_elec_2025, 'Penguncian arsip 2025/2026');

  -- 4. Current Period 2026/2027 in DRAFT (Ready for Admin to review or open)
  INSERT INTO public.elections (name, period_key, status, created_by)
  VALUES ('Pemira KMK ITERA 2026/2027', '2026/2027', 'DRAFT', v_admin_id)
  RETURNING id INTO v_elec_2026;

  INSERT INTO public.election_positions (election_id, name, display_order, is_active, created_by)
  VALUES (v_elec_2026, 'Ketua Umum KMK', 1, true, v_admin_id)
  RETURNING id INTO v_pos_2026_kahim;

  INSERT INTO public.election_positions (election_id, name, display_order, is_active, created_by)
  VALUES (v_elec_2026, 'Senator KMK', 2, true, v_admin_id)
  RETURNING id INTO v_pos_2026_senator;

  INSERT INTO public.candidates (
    election_id, position_id, candidate_number, name, photo_path,
    profile, vision, mission, work_program, is_active, created_by
  )
  VALUES
    (
      v_elec_2026, v_pos_2026_kahim, 1, 'Benediktus Raka Pratama',
      v_elec_2026::text || '/kahim-1.jpg',
      'Teknik Informatika 2023',
      'Mewujudkan KMK ITERA yang inklusif, bertumbuh dalam iman, dan berdampak.',
      '1. Penguatan komunitas doa\n2. Pengembangan kapasitas akademik & kepemimpinan',
      'KMK Fellowship, Kemah Rohani, Mentoring Akademik',
      true, v_admin_id
    ),
    (
      v_elec_2026, v_pos_2026_kahim, 2, 'Fransiskus Xaverius Dio',
      v_elec_2026::text || '/kahim-2.jpg',
      'Teknik Elektro 2023',
      'KMK ITERA sebagai rumah keluarga yang hangat dan profesional.',
      '1. Tata kelola organisasi transparan\n2. Kolaborasi lintas organisasi dan alumni',
      'Digitalisasi KMK, Pekan Olahraga & Seni KMK, Forum Alumni',
      true, v_admin_id
    ),
    (
      v_elec_2026, v_pos_2026_senator, 1, 'Klara Stella Maris',
      v_elec_2026::text || '/senator-1.jpg',
      'Perencanaan Wilayah dan Kota 2024',
      'Menjadi jembatan aspirasi anggota KMK yang responsif dan akuntabel.',
      '1. Menyerap aspirasi berkala\n2. Mengawal transparansi program kerja',
      'Kotak Aspirasi Digital, Musyawarah Evaluasi Semester',
      true, v_admin_id
    ),
    (
      v_elec_2026, v_pos_2026_senator, 2, 'Gregorius Aldo Wijaya',
      v_elec_2026::text || '/senator-2.jpg',
      'Teknik Mesin 2024',
      'Suara setiap anggota KMK didengar dan diperjuangkan.',
      '1. Pengawasan konstruktif\n2. Pendampingan anggota baru',
      'Rapat Dengar Pendapat Terbuka, Laporan Legislasi KMK',
      true, v_admin_id
    );
END;
$$;
