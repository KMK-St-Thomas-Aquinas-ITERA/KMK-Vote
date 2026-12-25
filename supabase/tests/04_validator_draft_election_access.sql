\set ON_ERROR_STOP on

BEGIN;

INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES (
  '99999999-9999-4999-8999-999999999991',
  'validator.draft.access@student.itera.ac.id',
  '{}'::jsonb
)
ON CONFLICT (id) DO UPDATE
SET email = EXCLUDED.email;

INSERT INTO public.staff_access (email_normalized, role, is_active)
VALUES ('validator.draft.access@student.itera.ac.id', 'VALIDATOR', true)
ON CONFLICT (email_normalized) DO UPDATE
SET role = EXCLUDED.role, is_active = true;

INSERT INTO public.elections (id, name, period_key, status, created_by)
VALUES (
  '99999999-9999-4999-8999-999999999992',
  'Validator DRAFT Access Test',
  '2099/2100-VALIDATOR-DRAFT-ACCESS',
  'DRAFT',
  '99999999-9999-4999-8999-999999999991'
)
ON CONFLICT (id) DO UPDATE
SET status = EXCLUDED.status;

SET LOCAL request.jwt.claims = '{"sub":"99999999-9999-4999-8999-999999999991","email":"validator.draft.access@student.itera.ac.id","role":"authenticated"}';
SET LOCAL request.jwt.claim.sub = '99999999-9999-4999-8999-999999999991';
SET LOCAL ROLE authenticated;

DO $$
BEGIN
  ASSERT EXISTS (
    SELECT 1
      FROM public.elections
     WHERE id = '99999999-9999-4999-8999-999999999992'
       AND status = 'DRAFT'
  ), 'Active Validator must be able to select a DRAFT election';
END;
$$;

ROLLBACK;
