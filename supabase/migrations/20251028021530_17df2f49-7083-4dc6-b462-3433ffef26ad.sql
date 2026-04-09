-- Drop the restrictive SELECT policy for events
DROP POLICY IF EXISTS "Users can view events from their organization" ON events;

-- Create a new policy that allows viewing all events
CREATE POLICY "Anyone can view all events"
ON events
FOR SELECT
USING (true);

-- Ensure UPDATE is restricted to own organization
DROP POLICY IF EXISTS "Org admins can manage their org events" ON events;

-- Recreate separate policies for INSERT, UPDATE, DELETE for org admins
CREATE POLICY "Org admins can create events in their org"
ON events
FOR INSERT
WITH CHECK (
  has_role(auth.uid(), 'organization_admin'::app_role) 
  AND organization_id IN (
    SELECT organization_id 
    FROM profiles 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Org admins can update their org events"
ON events
FOR UPDATE
USING (
  has_role(auth.uid(), 'organization_admin'::app_role) 
  AND organization_id IN (
    SELECT organization_id 
    FROM profiles 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Org admins can delete their org events"
ON events
FOR DELETE
USING (
  has_role(auth.uid(), 'organization_admin'::app_role) 
  AND organization_id IN (
    SELECT organization_id 
    FROM profiles 
    WHERE user_id = auth.uid()
  )
);