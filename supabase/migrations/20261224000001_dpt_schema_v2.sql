-- ============================================================================
-- Migration 05: SORA KMK v2.0 — DPT Otomatis & DPT Susulan Validator
-- Reference: PRD SORA KMK v2.0 (prd.md)
-- Archive of v1.2 manual validation scheme: git branch archive/v1-manual-validation
-- ============================================================================
-- Adds:
-- - public.election_dpt (NO agama column, NO login timestamps)
-- - Integrity & lifecycle triggers for election_dpt
-- - Strict RLS policies + Realtime publication for election_dpt
-- - RPCs:
--   - public.check_or_bind_dpt_voter(p_display_name text)
--   - public.add_dpt_voter(...)
--   - public.import_dpt_batch(p_election_id uuid, p_rows jsonb)
-- - Updates:
--   - public.get_my_voter_status(p_election_id uuid)
--   - public.cast_vote(p_election_id uuid, p_selections jsonb)
--   - public.get_election_participation_stats(p_election_id uuid)
--   - public.export_participants_csv(p_election_id uuid)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Table: public.election_dpt (PRD v2.0 Section 8.2)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.election_dpt (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES public.elections(id) ON DELETE RESTRICT,
  nim text NOT NULL,
  full_name text NOT NULL,
  faculty text,
  study_program text,
  gender text,
  cohort_year integer,
  auth_user_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  email_normalized text,
  voted_at timestamptz,
  source text NOT NULL DEFAULT 'IMPORT',
  added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now(),
  notes text,

  CONSTRAINT election_dpt_election_nim_unique UNIQUE (election_id, nim),
  CONSTRAINT election_dpt_nim_format_check CHECK (nim ~ '^[0-9]{9}$'),
  CONSTRAINT election_dpt_full_name_non_empty_check CHECK (btrim(full_name) <> ''),
  CONSTRAINT election_dpt_gender_check CHECK (gender IS NULL OR gender IN ('L', 'P')),
  CONSTRAINT election_dpt_cohort_year_check CHECK (cohort_year IS NULL OR (cohort_year >= 2014 AND cohort_year <= 2100)),
  CONSTRAINT election_dpt_source_check CHECK (source IN ('IMPORT', 'VALIDATOR_ADDED', 'ADMIN_ADDED')),
  CONSTRAINT election_dpt_email_format_check CHECK (
    email_normalized IS NULL
    OR (
      email_normalized = lower(btrim(email_normalized))
      AND email_normalized ~ '^[^@\s]+\.([0-9]{9})@student\.itera\.ac\.id$'
      AND nim = (regexp_match(email_normalized, '^[^@\s]+\.([0-9]{9})@student\.itera\.ac\.id$'))[1]
    )
  ),
  CONSTRAINT election_dpt_binding_pair_check CHECK (
    (auth_user_id IS NULL AND email_normalized IS NULL)
    OR (auth_user_id IS NOT NULL AND email_normalized IS NOT NULL)
  ),
  CONSTRAINT election_dpt_vote_requires_binding_check CHECK (
    voted_at IS NULL OR (auth_user_id IS NOT NULL AND email_normalized IS NOT NULL)
  ),
  CONSTRAINT election_dpt_validator_notes_check CHECK (
    source <> 'VALIDATOR_ADDED' OR (notes IS NOT NULL AND btrim(notes) <> '')
  )
);

-- Partial unique indexes so unbound rows (NULL) do not conflict
CREATE UNIQUE INDEX IF NOT EXISTS election_dpt_election_auth_user_unique_idx
  ON public.election_dpt (election_id, auth_user_id)
  WHERE auth_user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS election_dpt_election_email_unique_idx
  ON public.election_dpt (election_id, email_normalized)
  WHERE email_normalized IS NOT NULL;

-- Query & FK indexes (Supabase Postgres Best Practices)
CREATE INDEX IF NOT EXISTS election_dpt_election_voted_idx
  ON public.election_dpt (election_id)
  WHERE voted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS election_dpt_election_cohort_idx
  ON public.election_dpt (election_id, cohort_year);

CREATE INDEX IF NOT EXISTS election_dpt_election_faculty_idx
  ON public.election_dpt (election_id, faculty);

CREATE INDEX IF NOT EXISTS election_dpt_election_source_idx
  ON public.election_dpt (election_id, source);

CREATE INDEX IF NOT EXISTS election_dpt_auth_user_id_idx
  ON public.election_dpt (auth_user_id)
  WHERE auth_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS election_dpt_added_by_idx
  ON public.election_dpt (added_by)
  WHERE added_by IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. Integrity & Lifecycle Trigger for public.election_dpt
-- ----------------------------------------------------------------------------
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

  -- Normalize fields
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

    -- Once already voted, record is strictly immutable
    IF OLD.voted_at IS NOT NULL THEN
      RAISE EXCEPTION 'Pemilih DPT ini sudah menggunakan hak pilih; data tidak dapat diubah'
        USING ERRCODE = 'P0001';
    END IF;

    -- Once bound to an auth account, binding cannot be silently reassigned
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

DROP TRIGGER IF EXISTS trg_election_dpt_integrity ON public.election_dpt;
CREATE TRIGGER trg_election_dpt_integrity
  BEFORE INSERT OR UPDATE OR DELETE ON public.election_dpt
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_dpt_integrity();

-- ----------------------------------------------------------------------------
-- 3. RLS, Grants & Realtime for public.election_dpt
-- ----------------------------------------------------------------------------
ALTER TABLE public.election_dpt ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.election_dpt FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.election_dpt FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.election_dpt TO authenticated;
GRANT ALL ON TABLE public.election_dpt TO postgres, service_role;

-- Voter reads ONLY their own bound DPT row; active staff (ADMIN/VALIDATOR) read all rows
DROP POLICY IF EXISTS election_dpt_select_policy ON public.election_dpt;
CREATE POLICY election_dpt_select_policy
  ON public.election_dpt
  FOR SELECT
  TO authenticated
  USING (
    auth_user_id = (SELECT auth.uid())
    OR (SELECT private.is_active_staff())
  );

ALTER TABLE public.election_dpt REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime'
       AND schemaname = 'public'
       AND tablename = 'election_dpt'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.election_dpt;
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 4. RPC: public.check_or_bind_dpt_voter(p_display_name text DEFAULT NULL)
--    PRD v2.0 Section 5.2 & 7.1 (VOT-FR-02):
--    - Checks session email strictly matches @student.itera.ac.id + 9-digit NIM
--    - Checks OPEN election period
--    - Matches (election_id, nim) in public.election_dpt
--    - If not found -> returns { status: 'NOT_IN_DPT', nim, email_normalized }
--    - If found & unbound -> binds auth_user_id + email_normalized atomically
--    - Returns { status: 'OK', election, voter } with voter_status: 'BELUM_MEMILIH' | 'VOTED'
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_or_bind_dpt_voter(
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
  v_open_election public.elections%ROWTYPE;
  v_dpt public.election_dpt%ROWTYPE;
  v_existing_by_uid public.election_dpt%ROWTYPE;
  v_voter_status text;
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

  SELECT *
    INTO v_open_election
    FROM public.elections e
   WHERE e.status = 'OPEN'
   LIMIT 1;

  IF v_open_election.id IS NULL THEN
    RETURN jsonb_build_object(
      'status', 'NO_OPEN_ELECTION',
      'message', 'Belum ada periode pemilihan yang sedang dibuka.',
      'election', NULL,
      'voter', NULL
    );
  END IF;

  -- Check if this auth_user_id is already bound to a different NIM in this period
  SELECT *
    INTO v_existing_by_uid
    FROM public.election_dpt d
   WHERE d.election_id = v_open_election.id
     AND d.auth_user_id = v_uid;

  IF v_existing_by_uid.id IS NOT NULL AND v_existing_by_uid.nim <> v_nim THEN
    RAISE EXCEPTION 'Konflik identitas: akun Google ini sudah terikat dengan NIM berbeda (%) pada periode ini.',
      v_existing_by_uid.nim
      USING ERRCODE = '23505';
  END IF;

  -- Locate & lock the DPT row for (election_id, nim)
  SELECT *
    INTO v_dpt
    FROM public.election_dpt d
   WHERE d.election_id = v_open_election.id
     AND d.nim = v_nim
     FOR UPDATE;

  IF v_dpt.id IS NULL THEN
    RETURN jsonb_build_object(
      'status', 'NOT_IN_DPT',
      'message', 'NIM kamu tidak terdaftar sebagai pemilih tetap pada periode ini. Jika kamu anggota KMK, silakan hubungi panitia/Validator.',
      'nim', v_nim,
      'email_normalized', v_email,
      'election', jsonb_build_object(
        'id', v_open_election.id,
        'name', v_open_election.name,
        'period_key', v_open_election.period_key,
        'status', v_open_election.status
      ),
      'voter', NULL
    );
  END IF;

  -- Detect binding conflicts
  IF v_dpt.auth_user_id IS NOT NULL AND v_dpt.auth_user_id <> v_uid THEN
    RAISE EXCEPTION 'Konflik identitas: NIM % sudah terhubung dengan akun Google lain pada periode ini.',
      v_nim
      USING ERRCODE = '23505';
  END IF;

  IF v_dpt.email_normalized IS NOT NULL AND v_dpt.email_normalized <> v_email THEN
    RAISE EXCEPTION 'Konflik identitas: NIM % sudah terhubung dengan email Google lain pada periode ini.',
      v_nim
      USING ERRCODE = '23505';
  END IF;

  -- First login: bind auth_user_id & email_normalized to this DPT row
  IF v_dpt.auth_user_id IS NULL THEN
    UPDATE public.election_dpt
       SET auth_user_id = v_uid,
           email_normalized = v_email
     WHERE id = v_dpt.id
     RETURNING * INTO v_dpt;
  END IF;

  v_voter_status := CASE WHEN v_dpt.voted_at IS NOT NULL THEN 'VOTED' ELSE 'BELUM_MEMILIH' END;

  RETURN jsonb_build_object(
    'status', 'OK',
    'election', jsonb_build_object(
      'id', v_open_election.id,
      'name', v_open_election.name,
      'period_key', v_open_election.period_key,
      'status', v_open_election.status
    ),
    'voter', jsonb_build_object(
      'id', v_dpt.id,
      'election_id', v_dpt.election_id,
      'nim', v_dpt.nim,
      'full_name', v_dpt.full_name,
      'faculty', v_dpt.faculty,
      'study_program', v_dpt.study_program,
      'gender', v_dpt.gender,
      'cohort_year', v_dpt.cohort_year,
      'email_normalized', v_dpt.email_normalized,
      'voted_at', v_dpt.voted_at,
      'source', v_dpt.source,
      'voter_status', v_voter_status
    )
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_or_bind_dpt_voter(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_or_bind_dpt_voter(text) TO authenticated, service_role, postgres;

-- ----------------------------------------------------------------------------
-- 5. RPC: public.add_dpt_voter(...)
--    PRD v2.0 Section 7.2 (VAL-FR-04) & Section 3.2/3.3:
--    - Callable by active VALIDATOR or active ADMIN
--    - Allowed ONLY when election is DRAFT or OPEN
--    - Requires non-empty p_notes when called by VALIDATOR
--    - Records source ('VALIDATOR_ADDED' | 'ADMIN_ADDED'), added_by, added_at,
--      and writes an entry to public.audit_logs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.add_dpt_voter(
  p_election_id uuid,
  p_nim text,
  p_full_name text,
  p_faculty text DEFAULT NULL,
  p_study_program text DEFAULT NULL,
  p_gender text DEFAULT NULL,
  p_cohort_year integer DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_uid uuid;
  v_is_admin boolean;
  v_is_validator boolean;
  v_actor_role text;
  v_source text;
  v_election_status text;
  v_clean_nim text;
  v_clean_name text;
  v_clean_notes text;
  v_dpt public.election_dpt%ROWTYPE;
BEGIN
  v_actor_uid := (SELECT auth.uid());
  IF v_actor_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  v_is_admin := (SELECT private.is_active_admin());
  v_is_validator := (SELECT private.is_active_validator());

  IF NOT (v_is_admin OR v_is_validator) THEN
    RAISE EXCEPTION 'Access denied: only active VALIDATOR or ADMIN can add DPT voters'
      USING ERRCODE = '42501';
  END IF;

  IF v_is_admin THEN
    v_actor_role := 'ADMIN';
    v_source := 'ADMIN_ADDED';
  ELSE
    v_actor_role := 'VALIDATOR';
    v_source := 'VALIDATOR_ADDED';
  END IF;

  SELECT e.status
    INTO v_election_status
    FROM public.elections e
   WHERE e.id = p_election_id;

  IF v_election_status IS NULL THEN
    RAISE EXCEPTION 'Election % not found', p_election_id
      USING ERRCODE = 'P0002';
  END IF;

  IF v_election_status NOT IN ('DRAFT', 'OPEN') THEN
    RAISE EXCEPTION 'Tidak dapat menambahkan DPT karena periode berstatus % (hanya diizinkan saat DRAFT atau OPEN)',
      v_election_status
      USING ERRCODE = 'P0001';
  END IF;

  v_clean_nim := btrim(COALESCE(p_nim, ''));
  IF v_clean_nim !~ '^[0-9]{9}$' THEN
    RAISE EXCEPTION 'NIM wajib berupa tepat 9 digit angka'
      USING ERRCODE = '22023';
  END IF;

  v_clean_name := btrim(COALESCE(p_full_name, ''));
  IF v_clean_name = '' THEN
    RAISE EXCEPTION 'Nama lengkap mahasiswa wajib diisi'
      USING ERRCODE = '22023';
  END IF;

  v_clean_notes := NULLIF(btrim(COALESCE(p_notes, '')), '');
  IF v_actor_role = 'VALIDATOR' AND v_clean_notes IS NULL THEN
    RAISE EXCEPTION 'Alasan/catatan verifikasi wajib diisi saat Validator menambahkan DPT susulan'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.election_dpt d
     WHERE d.election_id = p_election_id
       AND d.nim = v_clean_nim
  ) THEN
    RAISE EXCEPTION 'NIM % sudah terdaftar pada DPT periode ini', v_clean_nim
      USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.election_dpt (
    election_id,
    nim,
    full_name,
    faculty,
    study_program,
    gender,
    cohort_year,
    source,
    added_by,
    added_at,
    notes
  )
  VALUES (
    p_election_id,
    v_clean_nim,
    v_clean_name,
    NULLIF(btrim(p_faculty), ''),
    NULLIF(btrim(p_study_program), ''),
    NULLIF(upper(btrim(p_gender)), ''),
    p_cohort_year,
    v_source,
    v_actor_uid,
    now(),
    v_clean_notes
  )
  RETURNING * INTO v_dpt;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, election_id, action, target_type, target_id, reason, metadata
  )
  VALUES (
    v_actor_uid,
    v_actor_role,
    v_dpt.election_id,
    'ADD_DPT_VOTER',
    'election_dpt',
    v_dpt.id::text,
    v_clean_notes,
    jsonb_build_object(
      'nim', v_dpt.nim,
      'full_name', v_dpt.full_name,
      'cohort_year', v_dpt.cohort_year,
      'source', v_dpt.source
    )
  );

  RETURN jsonb_build_object(
    'id', v_dpt.id,
    'election_id', v_dpt.election_id,
    'nim', v_dpt.nim,
    'full_name', v_dpt.full_name,
    'faculty', v_dpt.faculty,
    'study_program', v_dpt.study_program,
    'gender', v_dpt.gender,
    'cohort_year', v_dpt.cohort_year,
    'source', v_dpt.source,
    'added_by', v_dpt.added_by,
    'added_at', v_dpt.added_at,
    'notes', v_dpt.notes,
    'voter_status', 'BELUM_MEMILIH'
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.add_dpt_voter(uuid, text, text, text, text, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_dpt_voter(uuid, text, text, text, text, text, integer, text) TO authenticated, service_role, postgres;

-- ----------------------------------------------------------------------------
-- 6. RPC: public.import_dpt_batch(p_election_id uuid, p_rows jsonb)
--    Admin-only bulk DPT import during DRAFT period.
--    Expects JSON array of objects:
--      { nim, full_name, faculty?, study_program?, gender?, cohort_year? }
--    Explicitly ignores any `agama` key so religion is never stored.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.import_dpt_batch(
  p_election_id uuid,
  p_rows jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_uid uuid;
  v_election_status text;
  v_inserted_count integer := 0;
BEGIN
  v_actor_uid := (SELECT auth.uid());
  IF v_actor_uid IS NULL OR NOT (SELECT private.is_active_admin()) THEN
    RAISE EXCEPTION 'Access denied: only an active ADMIN can import DPT'
      USING ERRCODE = '42501';
  END IF;

  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'DPT payload must be a JSON array'
      USING ERRCODE = '22023';
  END IF;

  SELECT e.status INTO v_election_status FROM public.elections e WHERE e.id = p_election_id;
  IF v_election_status IS NULL THEN
    RAISE EXCEPTION 'Election % not found', p_election_id
      USING ERRCODE = 'P0002';
  END IF;

  IF v_election_status <> 'DRAFT' THEN
    RAISE EXCEPTION 'Impor massal DPT hanya diizinkan saat periode berstatus DRAFT (status saat ini: %)',
      v_election_status
      USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.election_dpt (
    election_id,
    nim,
    full_name,
    faculty,
    study_program,
    gender,
    cohort_year,
    source,
    added_by,
    added_at,
    notes
  )
  SELECT
    p_election_id,
    btrim(item ->> 'nim'),
    btrim(item ->> 'full_name'),
    NULLIF(btrim(item ->> 'faculty'), ''),
    NULLIF(btrim(item ->> 'study_program'), ''),
    NULLIF(upper(btrim(item ->> 'gender')), ''),
    CASE
      WHEN NULLIF(btrim(item ->> 'cohort_year'), '') ~ '^[0-9]{4}$'
      THEN (btrim(item ->> 'cohort_year'))::integer
      ELSE NULL
    END,
    'IMPORT',
    v_actor_uid,
    now(),
    NULL
  FROM jsonb_array_elements(p_rows) AS item
  WHERE btrim(COALESCE(item ->> 'nim', '')) ~ '^[0-9]{9}$'
    AND btrim(COALESCE(item ->> 'full_name', '')) <> ''
  ON CONFLICT (election_id, nim) DO NOTHING;

  GET DIAGNOSTICS v_inserted_count = ROW_COUNT;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, election_id, action, target_type, target_id, reason, metadata
  )
  VALUES (
    v_actor_uid,
    'ADMIN',
    p_election_id,
    'IMPORT_DPT_BATCH',
    'election_dpt',
    p_election_id::text,
    'Impor massal DPT awal',
    jsonb_build_object(
      'received_rows', jsonb_array_length(p_rows),
      'inserted_rows', v_inserted_count
    )
  );

  RETURN jsonb_build_object(
    'election_id', p_election_id,
    'received_rows', jsonb_array_length(p_rows),
    'inserted_rows', v_inserted_count
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.import_dpt_batch(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_dpt_batch(uuid, jsonb) TO authenticated, service_role, postgres;

-- ----------------------------------------------------------------------------
-- 7. Updated RPC: public.get_my_voter_status (now reads public.election_dpt)
-- ----------------------------------------------------------------------------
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
  v_dpt public.election_dpt%ROWTYPE;
  v_voter_status text;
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
      'voter', NULL,
      'in_dpt', false,
      'is_valid_itera_email', (v_nim IS NOT NULL)
    );
  END IF;

  -- Prefer bound row by auth_user_id, otherwise read-only check by extracted NIM
  SELECT *
    INTO v_dpt
    FROM public.election_dpt d
   WHERE d.election_id = v_election.id
     AND d.auth_user_id = v_uid;

  IF v_dpt.id IS NULL AND v_nim IS NOT NULL THEN
    SELECT *
      INTO v_dpt
      FROM public.election_dpt d
     WHERE d.election_id = v_election.id
       AND d.nim = v_nim;
  END IF;

  IF v_dpt.id IS NULL THEN
    RETURN jsonb_build_object(
      'election', jsonb_build_object(
        'id', v_election.id,
        'name', v_election.name,
        'period_key', v_election.period_key,
        'status', v_election.status
      ),
      'voter', NULL,
      'in_dpt', false,
      'is_valid_itera_email', (v_nim IS NOT NULL)
    );
  END IF;

  v_voter_status := CASE WHEN v_dpt.voted_at IS NOT NULL THEN 'VOTED' ELSE 'BELUM_MEMILIH' END;

  RETURN jsonb_build_object(
    'election', jsonb_build_object(
      'id', v_election.id,
      'name', v_election.name,
      'period_key', v_election.period_key,
      'status', v_election.status
    ),
    'voter', jsonb_build_object(
      'id', v_dpt.id,
      'election_id', v_dpt.election_id,
      'nim', v_dpt.nim,
      'full_name', v_dpt.full_name,
      'faculty', v_dpt.faculty,
      'study_program', v_dpt.study_program,
      'gender', v_dpt.gender,
      'cohort_year', v_dpt.cohort_year,
      'email_normalized', v_dpt.email_normalized,
      'voted_at', v_dpt.voted_at,
      'source', v_dpt.source,
      'voter_status', v_voter_status
    ),
    'in_dpt', true,
    'is_valid_itera_email', (v_nim IS NOT NULL)
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. Updated RPC: public.cast_vote (DPT-based atomic voting, NO manual gate)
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
  v_email text;
  v_nim text;
  v_election public.elections%ROWTYPE;
  v_dpt public.election_dpt%ROWTYPE;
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

  v_email := (SELECT private.current_user_email());
  v_nim := private.extract_itera_nim(COALESCE(v_email, ''));
  IF v_nim IS NULL THEN
    RAISE EXCEPTION 'Gunakan akun Google mahasiswa ITERA dengan format email institusi yang benar.'
      USING ERRCODE = 'P0001';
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

  -- Step 2: Locate and lock DPT row FOR UPDATE (blocks parallel double-vote requests)
  SELECT *
    INTO v_dpt
    FROM public.election_dpt d
   WHERE d.election_id = p_election_id
     AND d.nim = v_nim
     FOR UPDATE;

  IF v_dpt.id IS NULL THEN
    RAISE EXCEPTION 'NIM kamu tidak terdaftar sebagai pemilih tetap pada periode ini.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Step 3: Verify account binding consistency
  IF v_dpt.auth_user_id IS NOT NULL AND v_dpt.auth_user_id <> v_voter_uid THEN
    RAISE EXCEPTION 'Konflik identitas: NIM % sudah terhubung dengan akun Google lain pada periode ini.',
      v_nim
      USING ERRCODE = '23505';
  END IF;

  -- Step 4: Verify voter has not already voted
  IF v_dpt.voted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Anda sudah menggunakan hak pilih pada periode pemilihan ini.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Step 5: Validate completeness & uniqueness of selections against active positions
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

  SELECT count(DISTINCT (item ->> 'position_id')::uuid)
    INTO v_distinct_position_count
    FROM jsonb_array_elements(p_selections) AS item
   WHERE (item ->> 'position_id') IS NOT NULL
     AND (item ->> 'candidate_id') IS NOT NULL;

  IF v_distinct_position_count <> v_active_position_count THEN
    RAISE EXCEPTION 'Format pilihan tidak sah atau terdapat jabatan yang dipilih lebih dari satu kali.'
      USING ERRCODE = 'P0001';
  END IF;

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

  -- Step 6: Insert strictly anonymous ballot + selections in this transaction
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

  -- Step 7: Mark DPT row as voted (and ensure bound) atomically
  UPDATE public.election_dpt
     SET auth_user_id = COALESCE(auth_user_id, v_voter_uid),
         email_normalized = COALESCE(email_normalized, v_email),
         voted_at = now()
   WHERE id = v_dpt.id
   RETURNING * INTO v_dpt;

  -- Never return ballot_id or candidate selections!
  RETURN jsonb_build_object(
    'status', 'OK',
    'election_id', p_election_id,
    'voter_id', v_dpt.id,
    'voter_status', 'VOTED',
    'voted_at', v_dpt.voted_at
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 9. Updated RPC: public.get_election_participation_stats (Real DPT Turnout!)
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
    'by_faculty', v_by_faculty
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 10. Updated RPC: public.export_participants_csv (DPT participation status only)
--     Separated from aggregate results CSV; NO agama, NO candidate selections.
-- ----------------------------------------------------------------------------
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
    RAISE EXCEPTION 'Access denied: only an active ADMIN can export DPT participation CSV'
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

  v_csv := '"period_key","nim","full_name","faculty","study_program","gender","cohort_year","email_normalized","source","voter_status","voted_at","notes"';

  SELECT string_agg(
    concat_ws(
      ',',
      private.csv_safe_cell(v_election.period_key),
      private.csv_safe_cell(d.nim),
      private.csv_safe_cell(d.full_name),
      private.csv_safe_cell(COALESCE(d.faculty, '')),
      private.csv_safe_cell(COALESCE(d.study_program, '')),
      private.csv_safe_cell(COALESCE(d.gender, '')),
      private.csv_safe_cell(COALESCE(d.cohort_year::text, '')),
      private.csv_safe_cell(COALESCE(d.email_normalized, '')),
      private.csv_safe_cell(d.source),
      private.csv_safe_cell(CASE WHEN d.voted_at IS NOT NULL THEN 'VOTED' ELSE 'BELUM_MEMILIH' END),
      private.csv_safe_cell(COALESCE(d.voted_at::text, '')),
      private.csv_safe_cell(COALESCE(d.notes, ''))
    ),
    chr(10)
    ORDER BY d.cohort_year ASC NULLS LAST, d.nim ASC
  )
  INTO v_rows
  FROM public.election_dpt d
  WHERE d.election_id = p_election_id;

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
    jsonb_build_object('export_type', 'DPT_PARTICIPATION_ADMIN', 'election_status', v_election.status)
  );

  RETURN v_csv;
END;
$$;
