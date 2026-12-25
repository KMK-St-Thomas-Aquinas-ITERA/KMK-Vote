-- Allow active Validators to discover DRAFT periods for DPT additions.
-- Existing visibility for OPEN/CLOSED/LOCKED elections remains unchanged.
DROP POLICY IF EXISTS elections_select_policy ON public.elections;

CREATE POLICY elections_select_policy
  ON public.elections
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_active_admin())
    OR (SELECT private.is_active_validator())
    OR status IN ('OPEN', 'CLOSED', 'LOCKED')
  );
