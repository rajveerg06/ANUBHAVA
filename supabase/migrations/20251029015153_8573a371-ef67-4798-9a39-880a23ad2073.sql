-- Allow org admins to update all session request fields for their organization
DROP POLICY IF EXISTS "Org admins can update their org session requests" ON session_requests;

CREATE POLICY "Org admins can update their org session requests"
ON session_requests
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.user_id = swamiji_id
    AND p.organization_id IN (
      SELECT organization_id FROM profiles
      WHERE user_id = auth.uid()
    )
  )
  AND has_role(auth.uid(), 'organization_admin'::app_role)
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.user_id = swamiji_id
    AND p.organization_id IN (
      SELECT organization_id FROM profiles
      WHERE user_id = auth.uid()
    )
  )
  AND has_role(auth.uid(), 'organization_admin'::app_role)
);