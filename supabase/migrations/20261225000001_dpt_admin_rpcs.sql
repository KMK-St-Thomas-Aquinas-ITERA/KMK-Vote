-- ============================================================================
-- Migration 06: SORA KMK v2.0 — DPT Admin Correction RPCs & Prodi Turnout
-- Reference: PRD SORA KMK v2.0 (ADM-FR-03, ADM-FR-05)
-- ============================================================================
-- Adds:
-- - Index public.election_dpt_election_study_program_idx
-- - public.update_dpt_voter(...)  (ADMIN only, DRAFT/OPEN, unvoted only)
-- - public.delete_dpt_voter(...)  (ADMIN only, DRAFT & unvoted only)
-- Updates:
-- - public.get_election_participation_stats(p_election_id uuid)
--   to include by_study_program breakdown alongside by_cohort and by_faculty
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Index for study_program breakdown & filtering
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS election_dpt_election_study_program_idx
  ON public.election_dpt (election_id, study_program);

-- ----------------------------------------------------------------------------
-- 2. RPC: public.update_dpt_voter(...)
--    PRD v2.0 ADM-FR-03:
--    - Active ADMIN only
--    - Allowed ONLY when election is DRAFT or OPEN
--    - Rejects rows where voted_at IS NOT NULL (already voted = immutable)
--    - Locks nim & election_id (cannot be altered)
--    - Records before/after metadata in public.audit_logs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_dpt_voter(
  p_dpt_id uuid,
  p_full_name text,
  p_faculty text DEFAULT NULL,
  p_study_program text DEFAULT NULL,
  p_gender text DEFAULT NULL,
  p_cohort_year integer DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_uid uuid;
  v_old public.election_dpt%ROWTYPE;
  v_new public.election_dpt%ROWTYPE;
  v_election_status text;
  v_clean_name text;
  v_clean_faculty text;
  v_clean_prodi text;
  v_clean_gender text;
  v_clean_notes text;
  v_clean_reason text;
BEGIN
  v_actor_uid := (SELECT auth.uid());
  IF v_actor_uid IS NULL OR NOT (SELECT private.is_active_admin()) THEN
    RAISE EXCEPTION 'Access denied: only an active ADMIN can update DPT records'
      USING ERRCODE = '42501';
  END IF;

  IF p_dpt_id IS NULL THEN
    RAISE EXCEPTION 'Target DPT id is required'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
    INTO v_old
    FROM public.election_dpt d
   WHERE d.id = p_dpt_id
     FOR UPDATE;

  IF v_old.id IS NULL THEN
    RAISE EXCEPTION 'Data DPT % tidak ditemukan', p_dpt_id
      USING ERRCODE = 'P0002';
  END IF;

  SELECT e.status
    INTO v_election_status
    FROM public.elections e
   WHERE e.id = v_old.election_id;

  IF v_election_status IS NULL THEN
    RAISE EXCEPTION 'Election % not found', v_old.election_id
      USING ERRCODE = 'P0002';
  END IF;

  IF v_election_status NOT IN ('DRAFT', 'OPEN') THEN
    RAISE EXCEPTION 'Koreksi DPT ditolak karena periode berstatus % (hanya diizinkan saat DRAFT atau OPEN)',
      v_election_status
      USING ERRCODE = 'P0001';
  END IF;

  IF v_old.voted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Pemilih DPT ini sudah menggunakan hak pilih; data tidak dapat diubah'
      USING ERRCODE = 'P0001';
  END IF;

  v_clean_name := btrim(COALESCE(p_full_name, ''));
  IF v_clean_name = '' THEN
    RAISE EXCEPTION 'Nama lengkap mahasiswa wajib diisi'
      USING ERRCODE = '22023';
  END IF;

  v_clean_faculty := NULLIF(btrim(p_faculty), '');
  v_clean_prodi := NULLIF(btrim(p_study_program), '');
  v_clean_gender := NULLIF(upper(btrim(p_gender)), '');
  v_clean_notes := NULLIF(btrim(p_notes), '');
  v_clean_reason := NULLIF(btrim(p_reason), '');

  IF v_clean_gender IS NOT NULL AND v_clean_gender NOT IN ('L', 'P') THEN
    RAISE EXCEPTION 'Jenis kelamin wajib bernilai L, P, atau kosong'
      USING ERRCODE = '22023';
  END IF;

  IF p_cohort_year IS NOT NULL AND (p_cohort_year < 2014 OR p_cohort_year > 2100) THEN
    RAISE EXCEPTION 'Angkatan harus berada di rentang 2014–2100'
      USING ERRCODE = '22023';
  END IF;

  -- Preserve mandatory notes constraint for VALIDATOR_ADDED rows
  IF v_old.source = 'VALIDATOR_ADDED' AND v_clean_notes IS NULL THEN
    v_clean_notes := v_old.notes;
  END IF;

  UPDATE public.election_dpt
     SET full_name = v_clean_name,
         faculty = v_clean_faculty,
         study_program = v_clean_prodi,
         gender = v_clean_gender,
         cohort_year = p_cohort_year,
         notes = v_clean_notes
   WHERE id = v_old.id
   RETURNING * INTO v_new;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, election_id, action, target_type, target_id, reason, metadata
  )
  VALUES (
    v_actor_uid,
    'ADMIN',
    v_new.election_id,
    'UPDATE_DPT_VOTER',
    'election_dpt',
    v_new.id::text,
    COALESCE(v_clean_reason, 'Koreksi data DPT oleh Admin'),
    jsonb_build_object(
      'nim', v_new.nim,
      'before', jsonb_build_object(
        'full_name', v_old.full_name,
        'faculty', v_old.faculty,
        'study_program', v_old.study_program,
        'gender', v_old.gender,
        'cohort_year', v_old.cohort_year,
        'notes', v_old.notes
      ),
      'after', jsonb_build_object(
        'full_name', v_new.full_name,
        'faculty', v_new.faculty,
        'study_program', v_new.study_program,
        'gender', v_new.gender,
        'cohort_year', v_new.cohort_year,
        'notes', v_new.notes
      )
    )
  );

  RETURN jsonb_build_object(
    'id', v_new.id,
    'election_id', v_new.election_id,
    'nim', v_new.nim,
    'full_name', v_new.full_name,
    'faculty', v_new.faculty,
    'study_program', v_new.study_program,
    'gender', v_new.gender,
    'cohort_year', v_new.cohort_year,
    'email_normalized', v_new.email_normalized,
    'source', v_new.source,
    'notes', v_new.notes,
    'voted_at', v_new.voted_at,
    'voter_status', 'BELUM_MEMILIH'
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.update_dpt_voter(uuid, text, text, text, text, integer, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_dpt_voter(uuid, text, text, text, text, integer, text, text) TO authenticated, service_role, postgres;

-- ----------------------------------------------------------------------------
-- 3. RPC: public.delete_dpt_voter(p_dpt_id uuid, p_reason text DEFAULT NULL)
--    Active ADMIN only; strictly DRAFT & voted_at IS NULL.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_dpt_voter(
  p_dpt_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_uid uuid;
  v_old public.election_dpt%ROWTYPE;
  v_election_status text;
  v_clean_reason text;
BEGIN
  v_actor_uid := (SELECT auth.uid());
  IF v_actor_uid IS NULL OR NOT (SELECT private.is_active_admin()) THEN
    RAISE EXCEPTION 'Access denied: only an active ADMIN can delete DPT records'
      USING ERRCODE = '42501';
  END IF;

  IF p_dpt_id IS NULL THEN
    RAISE EXCEPTION 'Target DPT id is required'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
    INTO v_old
    FROM public.election_dpt d
   WHERE d.id = p_dpt_id
     FOR UPDATE;

  IF v_old.id IS NULL THEN
    RAISE EXCEPTION 'Data DPT % tidak ditemukan', p_dpt_id
      USING ERRCODE = 'P0002';
  END IF;

  SELECT e.status
    INTO v_election_status
    FROM public.elections e
   WHERE e.id = v_old.election_id;

  IF v_election_status IS DISTINCT FROM 'DRAFT' THEN
    RAISE EXCEPTION 'Penghapusan DPT hanya diizinkan saat periode berstatus DRAFT (status saat ini: %)',
      COALESCE(v_election_status, 'UNKNOWN')
      USING ERRCODE = 'P0001';
  END IF;

  IF v_old.voted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Baris DPT yang sudah memilih tidak dapat dihapus'
      USING ERRCODE = 'P0001';
  END IF;

  v_clean_reason := NULLIF(btrim(p_reason), '');

  DELETE FROM public.election_dpt WHERE id = v_old.id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, election_id, action, target_type, target_id, reason, metadata
  )
  VALUES (
    v_actor_uid,
    'ADMIN',
    v_old.election_id,
    'DELETE_DPT_VOTER',
    'election_dpt',
    v_old.id::text,
    COALESCE(v_clean_reason, 'Hapus data DPT saat DRAFT oleh Admin'),
    jsonb_build_object(
      'nim', v_old.nim,
      'full_name', v_old.full_name,
      'faculty', v_old.faculty,
      'study_program', v_old.study_program,
      'cohort_year', v_old.cohort_year,
      'source', v_old.source
    )
  );

  RETURN jsonb_build_object(
    'status', 'OK',
    'deleted_id', v_old.id,
    'election_id', v_old.election_id,
    'nim', v_old.nim
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_dpt_voter(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_dpt_voter(uuid, text) TO authenticated, service_role, postgres;

-- ----------------------------------------------------------------------------
-- 4. Updated RPC: public.get_election_participation_stats
--    Adds by_study_program (Prodi) breakdown (PRD v2.0 ADM-FR-05).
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
  v_voted integer;
  v_unvoted integer;
  v_import_count integer;
  v_validator_added integer;
  v_admin_added integer;
  v_turnout_percent numeric(5,2);
  v_by_cohort jsonb;
  v_by_faculty jsonb;
  v_by_study_program jsonb;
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
    count(*) FILTER (WHERE d.voted_at IS NOT NULL),
    count(*) FILTER (WHERE d.voted_at IS NULL),
    count(*) FILTER (WHERE d.source = 'IMPORT'),
    count(*) FILTER (WHERE d.source = 'VALIDATOR_ADDED'),
    count(*) FILTER (WHERE d.source = 'ADMIN_ADDED')
  INTO
    v_total,
    v_voted,
    v_unvoted,
    v_import_count,
    v_validator_added,
    v_admin_added
  FROM public.election_dpt d
  WHERE d.election_id = p_election_id;

  IF COALESCE(v_total, 0) > 0 THEN
    v_turnout_percent := round((v_voted::numeric / v_total::numeric) * 100, 2);
  ELSE
    v_turnout_percent := 0;
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'cohort_year', c.cohort_year,
        'total_dpt', c.total_dpt,
        'voted_count', c.voted_count,
        'turnout_percent', CASE WHEN c.total_dpt > 0 THEN round((c.voted_count::numeric / c.total_dpt::numeric) * 100, 2) ELSE 0 END
      )
      ORDER BY c.cohort_year ASC NULLS LAST
    ),
    '[]'::jsonb
  )
  INTO v_by_cohort
  FROM (
    SELECT
      d.cohort_year,
      count(*) AS total_dpt,
      count(*) FILTER (WHERE d.voted_at IS NOT NULL) AS voted_count
    FROM public.election_dpt d
    WHERE d.election_id = p_election_id
    GROUP BY d.cohort_year
  ) c;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'faculty', f.faculty,
        'total_dpt', f.total_dpt,
        'voted_count', f.voted_count,
        'turnout_percent', CASE WHEN f.total_dpt > 0 THEN round((f.voted_count::numeric / f.total_dpt::numeric) * 100, 2) ELSE 0 END
      )
      ORDER BY f.faculty ASC NULLS LAST
    ),
    '[]'::jsonb
  )
  INTO v_by_faculty
  FROM (
    SELECT
      COALESCE(d.faculty, 'Tidak Tercantum') AS faculty,
      count(*) AS total_dpt,
      count(*) FILTER (WHERE d.voted_at IS NOT NULL) AS voted_count
    FROM public.election_dpt d
    WHERE d.election_id = p_election_id
    GROUP BY COALESCE(d.faculty, 'Tidak Tercantum')
  ) f;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'faculty', sp.faculty,
        'study_program', sp.study_program,
        'total_dpt', sp.total_dpt,
        'voted_count', sp.voted_count,
        'turnout_percent', CASE WHEN sp.total_dpt > 0 THEN round((sp.voted_count::numeric / sp.total_dpt::numeric) * 100, 2) ELSE 0 END
      )
      ORDER BY sp.faculty ASC NULLS LAST, sp.study_program ASC NULLS LAST
    ),
    '[]'::jsonb
  )
  INTO v_by_study_program
  FROM (
    SELECT
      COALESCE(d.faculty, 'Tidak Tercantum') AS faculty,
      COALESCE(d.study_program, 'Tidak Tercantum') AS study_program,
      count(*) AS total_dpt,
      count(*) FILTER (WHERE d.voted_at IS NOT NULL) AS voted_count
    FROM public.election_dpt d
    WHERE d.election_id = p_election_id
    GROUP BY COALESCE(d.faculty, 'Tidak Tercantum'), COALESCE(d.study_program, 'Tidak Tercantum')
  ) sp;

  RETURN jsonb_build_object(
    'election_id', v_election.id,
    'election_name', v_election.name,
    'period_key', v_election.period_key,
    'election_status', v_election.status,
    'total_dpt', COALESCE(v_total, 0),
    'voted_count', COALESCE(v_voted, 0),
    'unvoted_count', COALESCE(v_unvoted, 0),
    'turnout_percent', v_turnout_percent,
    'import_count', COALESCE(v_import_count, 0),
    'validator_added_count', COALESCE(v_validator_added, 0),
    'admin_added_count', COALESCE(v_admin_added, 0),
    'by_cohort', v_by_cohort,
    'by_faculty', v_by_faculty,
    'by_study_program', v_by_study_program
  );
END;
$$;
