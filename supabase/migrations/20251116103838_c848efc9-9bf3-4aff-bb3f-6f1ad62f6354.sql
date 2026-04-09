-- Drop existing conflicting restrictive policies
DROP POLICY IF EXISTS "Swamijis can create events" ON events;
DROP POLICY IF EXISTS "Swamijis can create events in their organization" ON events;
DROP POLICY IF EXISTS "Swamijis can create live events" ON events;

-- Create a single, comprehensive PERMISSIVE policy for Swamijis
CREATE POLICY "Swamijis can create events (permissive)"
ON events
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'swamiji'::app_role) 
  AND created_by = auth.uid()
  AND (
    -- Allow if no org constraint needed (public events)
    organization_id IS NULL
    OR
    -- Allow if org_id matches user's organization
    organization_id IN (
      SELECT profiles.organization_id
      FROM profiles
      WHERE profiles.user_id = auth.uid()
        AND profiles.organization_id IS NOT NULL
    )
  )
);