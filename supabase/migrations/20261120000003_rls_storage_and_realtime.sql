-- ============================================================================
-- Migration 03: Auth Helpers, Row Level Security (RLS), Storage & Realtime
-- Product: SORA KMK — Sistem E-Voting Keluarga Mahasiswa Katolik ITERA
-- Reference: PRD SORA KMK v1.2 (Sections 3, 9.3, 12, 13)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Auth & Role Lookup Helpers in Schema `private`
--    Note: Uses auth.jwt() / auth.users, NEVER raw_user_meta_data for roles.
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA private TO authenticated, service_role, postgres;

CREATE OR REPLACE FUNCTION private.current_user_email()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_email text;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  v_email := NULLIF((SELECT auth.jwt()) ->> 'email', '');
  IF v_email IS NULL THEN
    SELECT u.email
      INTO v_email
      FROM auth.users u
     WHERE u.id = v_uid;
  END IF;

  IF v_email IS NULL THEN
    RETURN NULL;
  END IF;

  RETURN private.normalize_email(v_email);
END;
$$;

CREATE OR REPLACE FUNCTION private.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.staff_access sa
     WHERE (SELECT auth.uid()) IS NOT NULL
       AND sa.email_normalized = (SELECT private.current_user_email())
       AND sa.role = 'ADMIN'
       AND sa.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION private.is_active_validator()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.staff_access sa
     WHERE (SELECT auth.uid()) IS NOT NULL
       AND sa.email_normalized = (SELECT private.current_user_email())
       AND sa.role = 'VALIDATOR'
       AND sa.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION private.is_active_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.staff_access sa
     WHERE (SELECT auth.uid()) IS NOT NULL
       AND sa.email_normalized = (SELECT private.current_user_email())
       AND sa.role IN ('ADMIN', 'VALIDATOR')
       AND sa.is_active = true
  );
$$;

-- Storage helper: object path format is "<election_id>/<filename>"
-- Candidate photos can ONLY be uploaded, updated, or deleted by an active ADMIN
-- while the referenced election period is still in DRAFT status (PRD Section 9.3 ADM-FR-04).
CREATE OR REPLACE FUNCTION private.can_mutate_candidate_photo(p_object_name text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prefix text;
  v_election_id uuid;
BEGIN
  IF p_object_name IS NULL OR btrim(p_object_name) = '' THEN
    RETURN false;
  END IF;

  IF NOT (SELECT private.is_active_admin()) THEN
    RETURN false;
  END IF;

  v_prefix := split_part(p_object_name, '/', 1);
  IF v_prefix !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN false;
  END IF;

  v_election_id := v_prefix::uuid;

  RETURN EXISTS (
    SELECT 1
      FROM public.elections e
     WHERE e.id = v_election_id
       AND e.status = 'DRAFT'
  );
END;
$$;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  private.normalize_email(text),
  private.extract_itera_nim(text),
  private.is_valid_itera_student_email(text),
  private.csv_safe_cell(text),
  private.current_user_email(),
  private.is_active_admin(),
  private.is_active_validator(),
  private.is_active_staff(),
  private.can_mutate_candidate_photo(text)
TO authenticated, service_role, postgres;

-- ----------------------------------------------------------------------------
-- 2. Least-Privilege Table Grants & Row Level Security Activation
-- ----------------------------------------------------------------------------
ALTER TABLE public.elections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.elections FORCE ROW LEVEL SECURITY;

ALTER TABLE public.staff_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_access FORCE ROW LEVEL SECURITY;

ALTER TABLE public.election_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.election_participants FORCE ROW LEVEL SECURITY;

ALTER TABLE public.election_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.election_positions FORCE ROW LEVEL SECURITY;

ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates FORCE ROW LEVEL SECURITY;

ALTER TABLE public.ballots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ballots FORCE ROW LEVEL SECURITY;

ALTER TABLE public.ballot_selections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ballot_selections FORCE ROW LEVEL SECURITY;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;

-- Revoke all access from anon on all application tables (PRD Section 12.2)
REVOKE ALL ON TABLE
  public.elections,
  public.staff_access,
  public.election_participants,
  public.election_positions,
  public.candidates,
  public.ballots,
  public.ballot_selections,
  public.audit_logs
FROM PUBLIC, anon;

-- Revoke all direct access on ballots & ballot_selections from authenticated too!
-- Ballots can ONLY be written via cast_vote() and aggregated via get_election_results()
REVOKE ALL ON TABLE
  public.ballots,
  public.ballot_selections
FROM authenticated;

-- Participant and audit_logs writes must go through official RPCs; grant SELECT only
REVOKE ALL ON TABLE
  public.election_participants,
  public.audit_logs
FROM authenticated;

GRANT SELECT ON TABLE
  public.election_participants,
  public.audit_logs
TO authenticated;

-- Admin-managed tables grant SELECT, INSERT, UPDATE, DELETE to authenticated (guarded by RLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.elections,
  public.staff_access,
  public.election_positions,
  public.candidates
TO authenticated;

GRANT ALL ON TABLE
  public.elections,
  public.staff_access,
  public.election_participants,
  public.election_positions,
  public.candidates,
  public.ballots,
  public.ballot_selections,
  public.audit_logs
TO postgres, service_role;

-- ----------------------------------------------------------------------------
-- 3. RLS Policies per Table (Using `TO authenticated` and `(SELECT ...)` caching)
-- ----------------------------------------------------------------------------

-- 3.1 public.elections
DROP POLICY IF EXISTS elections_select_policy ON public.elections;
CREATE POLICY elections_select_policy
  ON public.elections
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_active_admin())
    OR status IN ('OPEN', 'CLOSED', 'LOCKED')
  );

DROP POLICY IF EXISTS elections_insert_admin_policy ON public.elections;
CREATE POLICY elections_insert_admin_policy
  ON public.elections
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_active_admin())
    AND status = 'DRAFT'
  );

DROP POLICY IF EXISTS elections_update_admin_policy ON public.elections;
CREATE POLICY elections_update_admin_policy
  ON public.elections
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_active_admin())
    AND status <> 'LOCKED'
  )
  WITH CHECK (
    (SELECT private.is_active_admin())
  );

DROP POLICY IF EXISTS elections_delete_admin_policy ON public.elections;
CREATE POLICY elections_delete_admin_policy
  ON public.elections
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_active_admin())
    AND status = 'DRAFT'
  );

-- 3.2 public.staff_access
DROP POLICY IF EXISTS staff_access_select_policy ON public.staff_access;
CREATE POLICY staff_access_select_policy
  ON public.staff_access
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_active_admin())
    OR email_normalized = (SELECT private.current_user_email())
  );

DROP POLICY IF EXISTS staff_access_insert_admin_policy ON public.staff_access;
CREATE POLICY staff_access_insert_admin_policy
  ON public.staff_access
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_active_admin()));

DROP POLICY IF EXISTS staff_access_update_admin_policy ON public.staff_access;
CREATE POLICY staff_access_update_admin_policy
  ON public.staff_access
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_active_admin()))
  WITH CHECK ((SELECT private.is_active_admin()));

DROP POLICY IF EXISTS staff_access_delete_admin_policy ON public.staff_access;
CREATE POLICY staff_access_delete_admin_policy
  ON public.staff_access
  FOR DELETE
  TO authenticated
  USING ((SELECT private.is_active_admin()));

-- 3.3 public.election_participants
-- Voter sees ONLY their own participant row; active Validator & Admin see participants
DROP POLICY IF EXISTS election_participants_select_policy ON public.election_participants;
CREATE POLICY election_participants_select_policy
  ON public.election_participants
  FOR SELECT
  TO authenticated
  USING (
    auth_user_id = (SELECT auth.uid())
    OR (SELECT private.is_active_staff())
  );

-- 3.4 public.election_positions
DROP POLICY IF EXISTS election_positions_select_policy ON public.election_positions;
CREATE POLICY election_positions_select_policy
  ON public.election_positions
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_active_admin())
    OR (
      is_active = true
      AND EXISTS (
        SELECT 1
          FROM public.elections e
         WHERE e.id = election_positions.election_id
           AND e.status IN ('OPEN', 'CLOSED', 'LOCKED')
      )
    )
  );

DROP POLICY IF EXISTS election_positions_insert_admin_policy ON public.election_positions;
CREATE POLICY election_positions_insert_admin_policy
  ON public.election_positions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_active_admin())
    AND EXISTS (
      SELECT 1
        FROM public.elections e
       WHERE e.id = election_positions.election_id
         AND e.status = 'DRAFT'
    )
  );

DROP POLICY IF EXISTS election_positions_update_admin_policy ON public.election_positions;
CREATE POLICY election_positions_update_admin_policy
  ON public.election_positions
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_active_admin())
    AND EXISTS (
      SELECT 1
        FROM public.elections e
       WHERE e.id = election_positions.election_id
         AND e.status = 'DRAFT'
    )
  )
  WITH CHECK (
    (SELECT private.is_active_admin())
    AND EXISTS (
      SELECT 1
        FROM public.elections e
       WHERE e.id = election_positions.election_id
         AND e.status = 'DRAFT'
    )
  );

DROP POLICY IF EXISTS election_positions_delete_admin_policy ON public.election_positions;
CREATE POLICY election_positions_delete_admin_policy
  ON public.election_positions
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_active_admin())
    AND EXISTS (
      SELECT 1
        FROM public.elections e
       WHERE e.id = election_positions.election_id
         AND e.status = 'DRAFT'
    )
  );

-- 3.5 public.candidates
DROP POLICY IF EXISTS candidates_select_policy ON public.candidates;
CREATE POLICY candidates_select_policy
  ON public.candidates
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_active_admin())
    OR (
      is_active = true
      AND EXISTS (
        SELECT 1
          FROM public.elections e
         WHERE e.id = candidates.election_id
           AND e.status IN ('OPEN', 'CLOSED', 'LOCKED')
      )
    )
  );

DROP POLICY IF EXISTS candidates_insert_admin_policy ON public.candidates;
CREATE POLICY candidates_insert_admin_policy
  ON public.candidates
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_active_admin())
    AND EXISTS (
      SELECT 1
        FROM public.elections e
       WHERE e.id = candidates.election_id
         AND e.status = 'DRAFT'
    )
  );

DROP POLICY IF EXISTS candidates_update_admin_policy ON public.candidates;
CREATE POLICY candidates_update_admin_policy
  ON public.candidates
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_active_admin())
    AND EXISTS (
      SELECT 1
        FROM public.elections e
       WHERE e.id = candidates.election_id
         AND e.status = 'DRAFT'
    )
  )
  WITH CHECK (
    (SELECT private.is_active_admin())
    AND EXISTS (
      SELECT 1
        FROM public.elections e
       WHERE e.id = candidates.election_id
         AND e.status = 'DRAFT'
    )
  );

DROP POLICY IF EXISTS candidates_delete_admin_policy ON public.candidates;
CREATE POLICY candidates_delete_admin_policy
  ON public.candidates
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_active_admin())
    AND EXISTS (
      SELECT 1
        FROM public.elections e
       WHERE e.id = candidates.election_id
         AND e.status = 'DRAFT'
    )
  );

-- 3.6 public.audit_logs
DROP POLICY IF EXISTS audit_logs_select_policy ON public.audit_logs;
CREATE POLICY audit_logs_select_policy
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_active_admin())
    OR (
      (SELECT private.is_active_validator())
      AND actor_auth_user_id = (SELECT auth.uid())
    )
  );

-- ----------------------------------------------------------------------------
-- 4. Supabase Storage Bucket & Policies (`candidate-photos`)
--    Enforces PRD Section 9.3 ADM-FR-04 & Section 12.4:
--    - Publicly readable for displaying candidate photos on Voting app
--    - INSERT, UPDATE, DELETE allowed ONLY for active ADMIN while the target
--      election (`<election_id>/<filename>`) is in DRAFT status.
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'candidate-photos',
  'candidate-photos',
  true,
  5242880, -- 5 MiB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$
BEGIN
  EXECUTE 'ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DROP POLICY IF EXISTS candidate_photos_select_policy ON storage.objects;
CREATE POLICY candidate_photos_select_policy
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'candidate-photos');

DROP POLICY IF EXISTS candidate_photos_insert_admin_draft_policy ON storage.objects;
CREATE POLICY candidate_photos_insert_admin_draft_policy
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'candidate-photos'
    AND (SELECT private.can_mutate_candidate_photo(name))
  );

DROP POLICY IF EXISTS candidate_photos_update_admin_draft_policy ON storage.objects;
CREATE POLICY candidate_photos_update_admin_draft_policy
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'candidate-photos'
    AND (SELECT private.can_mutate_candidate_photo(name))
  )
  WITH CHECK (
    bucket_id = 'candidate-photos'
    AND (SELECT private.can_mutate_candidate_photo(name))
  );

DROP POLICY IF EXISTS candidate_photos_delete_admin_draft_policy ON storage.objects;
CREATE POLICY candidate_photos_delete_admin_draft_policy
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'candidate-photos'
    AND (SELECT private.can_mutate_candidate_photo(name))
  );

-- ----------------------------------------------------------------------------
-- 5. Supabase Realtime Configuration (PRD Section 13)
--    Publish ONLY election_participants and elections; NEVER ballots!
-- ----------------------------------------------------------------------------
ALTER TABLE public.election_participants REPLICA IDENTITY FULL;
ALTER TABLE public.elections REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime'
       AND schemaname = 'public'
       AND tablename = 'election_participants'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.election_participants;
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime'
       AND schemaname = 'public'
       AND tablename = 'elections'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.elections;
  END IF;
END
$$;
