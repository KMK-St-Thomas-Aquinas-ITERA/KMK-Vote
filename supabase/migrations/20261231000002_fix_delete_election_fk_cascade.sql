-- ============================================================================
-- Migration 09: Fix public.delete_election() for ON DELETE RESTRICT FKs
--               and audit_logs ON DELETE SET NULL trigger compatibility
-- ============================================================================

-- 1. Allow ONLY the FK ON DELETE SET NULL on audit_logs.election_id strictly
--    inside public.delete_election(), while keeping every audit log row &
--    all its historical columns strictly append-only and immutable.
CREATE OR REPLACE FUNCTION private.enforce_audit_log_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND COALESCE(current_setting('sora.in_delete_election_rpc', true), '') = 'true'
     AND OLD.election_id IS NOT NULL
     AND NEW.election_id IS NULL
     AND NEW.id = OLD.id
     AND NEW.actor_auth_user_id IS NOT DISTINCT FROM OLD.actor_auth_user_id
     AND NEW.actor_role = OLD.actor_role
     AND NEW.action = OLD.action
     AND NEW.target_type = OLD.target_type
     AND NEW.target_id IS NOT DISTINCT FROM OLD.target_id
     AND NEW.reason IS NOT DISTINCT FROM OLD.reason
     AND NEW.metadata IS NOT DISTINCT FROM OLD.metadata
     AND NEW.created_at = OLD.created_at THEN
    RETURN NEW;
  END IF;

  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    RAISE EXCEPTION 'Audit logs are append-only and cannot be modified or deleted'
      USING ERRCODE = 'P0001';
  END IF;

  IF NEW.metadata ?| ARRAY['ballot_id', 'ballot_selections', 'selected_candidates', 'candidate_selections'] THEN
    RAISE EXCEPTION 'Audit logs must never record ballot IDs or individual candidate selections'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

-- 2. Delete child records in FK-safe leaf-to-root order before deleting elections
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

  -- Delete child tables in FK-safe order (ballots, election_dpt, election_participants use ON DELETE RESTRICT)
  DELETE FROM public.ballot_selections WHERE election_id = p_election_id;
  DELETE FROM public.ballots WHERE election_id = p_election_id;
  DELETE FROM public.candidates WHERE election_id = p_election_id;
  DELETE FROM public.election_positions WHERE election_id = p_election_id;
  DELETE FROM public.election_dpt WHERE election_id = p_election_id;
  DELETE FROM public.election_participants WHERE election_id = p_election_id;
  DELETE FROM public.elections WHERE id = p_election_id;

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
