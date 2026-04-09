-- Allow org admins to view session requests for swamijis in their organization
CREATE POLICY "Org admins can view their org session requests"
ON session_requests
FOR SELECT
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
);

-- Allow org admins to update session requests for their org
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

-- Allow org admins to join sessions as participants
CREATE POLICY "Org admins can join their org sessions"
ON session_participants
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = participant_id
  AND (
    EXISTS (
      SELECT 1 FROM live_sessions ls
      WHERE ls.id = session_participants.session_id
      AND ls.session_type = 'public'
    )
    OR has_role(auth.uid(), 'organization_admin'::app_role)
  )
);