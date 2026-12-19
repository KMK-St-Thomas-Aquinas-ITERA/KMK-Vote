-- ============================================================================
-- Migration 01: Core Schema, Helper Functions, Tables, Constraints & Indexes
-- Product: SORA KMK — Sistem E-Voting Keluarga Mahasiswa Katolik ITERA
-- Reference: PRD SORA KMK v1.2 (Sections 5, 6, 10, 11, 12)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 0. Compatibility Bootstrap for Standalone PostgreSQL Test Containers
--    (On Supabase Cloud / Supabase CLI, roles, auth, storage, and
--     supabase_realtime already exist and these blocks are no-ops.)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    EXECUTE 'CREATE SCHEMA auth';
    EXECUTE 'GRANT USAGE ON SCHEMA auth TO PUBLIC, anon, authenticated, service_role';

    EXECUTE $sql$
      CREATE TABLE auth.users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email text UNIQUE,
        raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb,
        raw_app_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    $sql$;

    EXECUTE 'GRANT SELECT ON TABLE auth.users TO postgres, service_role';

    EXECUTE $sql$
      CREATE FUNCTION auth.uid()
      RETURNS uuid
      LANGUAGE sql
      STABLE
      AS $fn$
        SELECT COALESCE(
          NULLIF(current_setting('request.jwt.claim.sub', true), ''),
          (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
        )::uuid;
      $fn$
    $sql$;

    EXECUTE $sql$
      CREATE FUNCTION auth.jwt()
      RETURNS jsonb
      LANGUAGE sql
      STABLE
      AS $fn$
        SELECT COALESCE(
          NULLIF(current_setting('request.jwt.claims', true), '')::jsonb,
          jsonb_build_object(
            'sub', NULLIF(current_setting('request.jwt.claim.sub', true), ''),
            'email', NULLIF(current_setting('request.jwt.claim.email', true), ''),
            'role', NULLIF(current_setting('request.jwt.claim.role', true), '')
          )
        );
      $fn$
    $sql$;

    EXECUTE 'GRANT EXECUTE ON FUNCTION auth.uid() TO PUBLIC, anon, authenticated, service_role';
    EXECUTE 'GRANT EXECUTE ON FUNCTION auth.jwt() TO PUBLIC, anon, authenticated, service_role';
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'storage') THEN
    EXECUTE 'CREATE SCHEMA storage';
    EXECUTE 'GRANT USAGE ON SCHEMA storage TO PUBLIC, anon, authenticated, service_role';

    EXECUTE $sql$
      CREATE TABLE storage.buckets (
        id text PRIMARY KEY,
        name text NOT NULL UNIQUE,
        owner uuid,
        public boolean DEFAULT false,
        file_size_limit bigint,
        allowed_mime_types text[],
        created_at timestamptz DEFAULT now(),
        updated_at timestamptz DEFAULT now()
      )
    $sql$;

    EXECUTE $sql$
      CREATE TABLE storage.objects (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        bucket_id text REFERENCES storage.buckets(id),
        name text,
        owner uuid,
        owner_id text,
        metadata jsonb,
        path_tokens text[] GENERATED ALWAYS AS (string_to_array(name, '/')) STORED,
        version text,
        created_at timestamptz DEFAULT now(),
        updated_at timestamptz DEFAULT now(),
        last_accessed_at timestamptz DEFAULT now(),
         UNIQUE (bucket_id, name)
      )
    $sql$;

    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE storage.buckets TO postgres, service_role';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE storage.objects TO postgres, service_role, authenticated';
    EXECUTE 'GRANT SELECT ON TABLE storage.buckets, storage.objects TO anon';
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 1. Private Schema & Pure Helper Functions
-- ----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO postgres, service_role;

-- Normalize email: trim whitespace and convert to lowercase (PRD Section 5.1)
CREATE OR REPLACE FUNCTION private.normalize_email(p_email text)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = ''
AS $$
  SELECT lower(btrim(p_email));
$$;

-- Extract 9-digit NIM after last dot before @student.itera.ac.id (PRD Section 5.1)
-- Pattern: \.([0-9]{9})@student\.itera\.ac\.id$ with a valid local prefix before the dot
CREATE OR REPLACE FUNCTION private.extract_itera_nim(p_email text)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = ''
AS $$
  SELECT (regexp_match(
    lower(btrim(p_email)),
    '^[^@\s]+\.([0-9]{9})@student\.itera\.ac\.id$'
  ))[1];
$$;

-- Check if email strictly matches ITERA student format with extractable 9-digit NIM
CREATE OR REPLACE FUNCTION private.is_valid_itera_student_email(p_email text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = ''
AS $$
  SELECT lower(btrim(p_email)) ~ '^[^@\s]+\.([0-9]{9})@student\.itera\.ac\.id$';
$$;

-- Sanitize CSV cell against spreadsheet formula injection (PRD Section 9.3 ADM-FR-09)
CREATE OR REPLACE FUNCTION private.csv_safe_cell(p_val text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_clean text;
BEGIN
  IF p_val IS NULL THEN
    RETURN '""';
  END IF;

  v_clean := p_val;
  -- Prefix dangerous leading formula characters with single quote
  IF left(v_clean, 1) IN ('=', '+', '-', '@', chr(9), chr(13), chr(10)) THEN
    v_clean := '''' || v_clean;
  END IF;

  -- Escape internal double quotes and wrap in double quotes
  RETURN '"' || replace(v_clean, '"', '""') || '"';
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Table 1: public.elections (PRD Section 10.2)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.elections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  period_key text NOT NULL,
  status text NOT NULL DEFAULT 'DRAFT',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  opened_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  opened_at timestamptz,
  closed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  closed_at timestamptz,
  locked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  locked_at timestamptz,

  CONSTRAINT elections_name_non_empty_check CHECK (btrim(name) <> ''),
  CONSTRAINT elections_period_key_non_empty_check CHECK (btrim(period_key) <> ''),
  CONSTRAINT elections_status_check CHECK (status IN ('DRAFT', 'OPEN', 'CLOSED', 'LOCKED')),
  CONSTRAINT elections_name_unique UNIQUE (name),
  CONSTRAINT elections_period_key_unique UNIQUE (period_key),
  CONSTRAINT elections_lifecycle_timestamps_check CHECK (
    (status = 'DRAFT' AND opened_at IS NULL AND closed_at IS NULL AND locked_at IS NULL) OR
    (status = 'OPEN' AND opened_at IS NOT NULL AND closed_at IS NULL AND locked_at IS NULL) OR
    (status = 'CLOSED' AND opened_at IS NOT NULL AND closed_at IS NOT NULL AND locked_at IS NULL) OR
    (status = 'LOCKED' AND opened_at IS NOT NULL AND closed_at IS NOT NULL AND locked_at IS NOT NULL)
  )
);

-- At most ONE election can be OPEN globally at any time (PRD Sections 6.2, 9.3, 10.1)
CREATE UNIQUE INDEX IF NOT EXISTS elections_single_open_idx
  ON public.elections ((status))
  WHERE status = 'OPEN';

CREATE INDEX IF NOT EXISTS elections_status_idx ON public.elections (status);
CREATE INDEX IF NOT EXISTS elections_created_by_idx ON public.elections (created_by);
CREATE INDEX IF NOT EXISTS elections_opened_by_idx ON public.elections (opened_by);
CREATE INDEX IF NOT EXISTS elections_closed_by_idx ON public.elections (closed_by);
CREATE INDEX IF NOT EXISTS elections_locked_by_idx ON public.elections (locked_by);

-- ----------------------------------------------------------------------------
-- 3. Table 2: public.staff_access (PRD Section 10.3)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.staff_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email_normalized text NOT NULL,
  role text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT staff_access_email_normalized_unique UNIQUE (email_normalized),
  CONSTRAINT staff_access_role_check CHECK (role IN ('ADMIN', 'VALIDATOR')),
  CONSTRAINT staff_access_email_format_check CHECK (
    email_normalized = lower(btrim(email_normalized))
    AND email_normalized ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  )
);

CREATE INDEX IF NOT EXISTS staff_access_active_email_role_idx
  ON public.staff_access (email_normalized, role)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS staff_access_created_by_idx
  ON public.staff_access (created_by);

-- ----------------------------------------------------------------------------
-- 4. Table 3: public.election_participants (PRD Section 10.4)
--    IMPORTANT: No first_login_at, last_login_at, created_at, or updated_at!
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.election_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES public.elections(id) ON DELETE RESTRICT,
  auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  email_normalized text NOT NULL,
  nim text NOT NULL,
  display_name text,
  validation_status text NOT NULL DEFAULT 'PENDING',
  validated_at timestamptz,
  validated_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  voted_at timestamptz,

  CONSTRAINT election_participants_election_email_unique UNIQUE (election_id, email_normalized),
  CONSTRAINT election_participants_election_auth_user_unique UNIQUE (election_id, auth_user_id),
  CONSTRAINT election_participants_validation_status_check CHECK (validation_status IN ('PENDING', 'VALIDATED')),
  CONSTRAINT election_participants_itera_email_check CHECK (
    email_normalized = lower(btrim(email_normalized))
    AND email_normalized ~ '^[^@\s]+\.([0-9]{9})@student\.itera\.ac\.id$'
  ),
  CONSTRAINT election_participants_nim_check CHECK (
    nim ~ '^[0-9]{9}$'
    AND nim = (regexp_match(email_normalized, '^[^@\s]+\.([0-9]{9})@student\.itera\.ac\.id$'))[1]
  ),
  CONSTRAINT election_participants_validation_integrity_check CHECK (
    (validation_status = 'PENDING' AND validated_at IS NULL AND validated_by IS NULL AND voted_at IS NULL) OR
    (validation_status = 'VALIDATED' AND validated_at IS NOT NULL)
  ),
  CONSTRAINT election_participants_vote_integrity_check CHECK (
    voted_at IS NULL OR (validation_status = 'VALIDATED' AND validated_at IS NOT NULL AND voted_at >= validated_at)
  )
);

CREATE INDEX IF NOT EXISTS election_participants_election_status_idx
  ON public.election_participants (election_id, validation_status);

CREATE INDEX IF NOT EXISTS election_participants_election_nim_idx
  ON public.election_participants (election_id, nim);

CREATE INDEX IF NOT EXISTS election_participants_election_voted_idx
  ON public.election_participants (election_id)
  WHERE voted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS election_participants_auth_user_id_idx
  ON public.election_participants (auth_user_id);

CREATE INDEX IF NOT EXISTS election_participants_validated_by_idx
  ON public.election_participants (validated_by);

-- ----------------------------------------------------------------------------
-- 5. Table 4: public.election_positions (PRD Section 10.5)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.election_positions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES public.elections(id) ON DELETE CASCADE,
  name text NOT NULL,
  display_order integer NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT election_positions_name_non_empty_check CHECK (btrim(name) <> ''),
  CONSTRAINT election_positions_display_order_check CHECK (display_order >= 1),
  CONSTRAINT election_positions_election_name_unique UNIQUE (election_id, name),
  CONSTRAINT election_positions_election_order_unique UNIQUE (election_id, display_order),
  CONSTRAINT election_positions_id_election_unique UNIQUE (id, election_id)
);

CREATE INDEX IF NOT EXISTS election_positions_election_order_idx
  ON public.election_positions (election_id, display_order);

CREATE INDEX IF NOT EXISTS election_positions_created_by_idx
  ON public.election_positions (created_by);

-- ----------------------------------------------------------------------------
-- 6. Table 5: public.candidates (PRD Section 10.6)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL,
  position_id uuid NOT NULL,
  candidate_number integer,
  name text NOT NULL,
  photo_path text,
  profile text,
  vision text,
  mission text,
  work_program text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT candidates_name_non_empty_check CHECK (btrim(name) <> ''),
  CONSTRAINT candidates_number_positive_check CHECK (candidate_number IS NULL OR candidate_number >= 1),
  CONSTRAINT candidates_position_election_fkey
    FOREIGN KEY (position_id, election_id)
    REFERENCES public.election_positions(id, election_id)
    ON DELETE CASCADE,
  CONSTRAINT candidates_position_number_unique UNIQUE (position_id, candidate_number),
  CONSTRAINT candidates_id_position_election_unique UNIQUE (id, position_id, election_id)
);

CREATE INDEX IF NOT EXISTS candidates_election_position_idx
  ON public.candidates (election_id, position_id);

CREATE INDEX IF NOT EXISTS candidates_position_number_idx
  ON public.candidates (position_id, candidate_number);

CREATE INDEX IF NOT EXISTS candidates_created_by_idx
  ON public.candidates (created_by);

-- ----------------------------------------------------------------------------
-- 7. Table 6: public.ballots (PRD Section 10.7)
--    IMPORTANT: Strictly anonymous container — no identity FK, no timestamp!
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ballots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES public.elections(id) ON DELETE RESTRICT,

  CONSTRAINT ballots_id_election_unique UNIQUE (id, election_id)
);

CREATE INDEX IF NOT EXISTS ballots_election_id_idx
  ON public.ballots (election_id);

-- ----------------------------------------------------------------------------
-- 8. Table 7: public.ballot_selections (PRD Section 10.7)
--    IMPORTANT: Composite FKs guarantee candidate & position belong to same
--    election as the ballot; UNIQUE (ballot_id, position_id) guarantees at
--    most 1 selection per position per ballot.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ballot_selections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ballot_id uuid NOT NULL,
  election_id uuid NOT NULL,
  position_id uuid NOT NULL,
  candidate_id uuid NOT NULL,

  CONSTRAINT ballot_selections_ballot_position_unique UNIQUE (ballot_id, position_id),
  CONSTRAINT ballot_selections_ballot_election_fkey
    FOREIGN KEY (ballot_id, election_id)
    REFERENCES public.ballots(id, election_id)
    ON DELETE CASCADE,
  CONSTRAINT ballot_selections_position_election_fkey
    FOREIGN KEY (position_id, election_id)
    REFERENCES public.election_positions(id, election_id)
    ON DELETE RESTRICT,
  CONSTRAINT ballot_selections_candidate_position_election_fkey
    FOREIGN KEY (candidate_id, position_id, election_id)
    REFERENCES public.candidates(id, position_id, election_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ballot_selections_tally_idx
  ON public.ballot_selections (election_id, position_id, candidate_id);

CREATE INDEX IF NOT EXISTS ballot_selections_ballot_election_idx
  ON public.ballot_selections (ballot_id, election_id);

CREATE INDEX IF NOT EXISTS ballot_selections_position_election_idx
  ON public.ballot_selections (position_id, election_id);

CREATE INDEX IF NOT EXISTS ballot_selections_candidate_pos_elec_idx
  ON public.ballot_selections (candidate_id, position_id, election_id);

-- ----------------------------------------------------------------------------
-- 9. Table 8: public.audit_logs (PRD Section 10.8)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role text NOT NULL,
  election_id uuid REFERENCES public.elections(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT audit_logs_actor_role_check CHECK (actor_role IN ('ADMIN', 'VALIDATOR', 'SYSTEM')),
  CONSTRAINT audit_logs_action_non_empty_check CHECK (btrim(action) <> ''),
  CONSTRAINT audit_logs_target_type_non_empty_check CHECK (btrim(target_type) <> '')
);

CREATE INDEX IF NOT EXISTS audit_logs_election_created_idx
  ON public.audit_logs (election_id, created_at DESC);

CREATE INDEX IF NOT EXISTS audit_logs_actor_created_idx
  ON public.audit_logs (actor_auth_user_id, created_at DESC);
