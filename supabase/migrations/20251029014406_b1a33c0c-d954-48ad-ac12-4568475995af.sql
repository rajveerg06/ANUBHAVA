-- Allow org admins to update questions in their organization
CREATE POLICY "Org admins can update their org questions"
ON questions
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'organization_admin'::app_role)
  AND organization_id IN (
    SELECT organization_id FROM profiles
    WHERE user_id = auth.uid()
  )
)
WITH CHECK (
  has_role(auth.uid(), 'organization_admin'::app_role)
  AND organization_id IN (
    SELECT organization_id FROM profiles
    WHERE user_id = auth.uid()
  )
);

-- Allow org admins to delete questions in their organization
CREATE POLICY "Org admins can delete their org questions"
ON questions
FOR DELETE
TO authenticated
USING (
  has_role(auth.uid(), 'organization_admin'::app_role)
  AND organization_id IN (
    SELECT organization_id FROM profiles
    WHERE user_id = auth.uid()
  )
);