-- Fix infinite recursion in RLS policies
-- Drop the problematic policies
DROP POLICY IF EXISTS "Anyone can view accessible events" ON events;
DROP POLICY IF EXISTS "Event organizers can view all registrations" ON event_registrations;

-- Create non-recursive policy for events SELECT
CREATE POLICY "Anyone can view accessible events" ON events
FOR SELECT
TO authenticated
USING (
  is_private = false 
  OR requested_by = auth.uid()
  OR created_by = auth.uid()
  OR has_role(auth.uid(), 'facilitator'::app_role)
  OR (
    has_role(auth.uid(), 'organization_admin'::app_role) 
    AND organization_id IN (
      SELECT organization_id FROM profiles WHERE user_id = auth.uid()
    )
  )
);

-- Create non-recursive policy for event_registrations SELECT
CREATE POLICY "Event organizers can view all registrations" ON event_registrations
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR has_role(auth.uid(), 'facilitator'::app_role)
  OR (
    has_role(auth.uid(), 'organization_admin'::app_role)
    AND EXISTS (
      SELECT 1 FROM events e
      JOIN profiles p ON p.organization_id = e.organization_id
      WHERE e.id = event_registrations.event_id
      AND p.user_id = auth.uid()
    )
  )
  OR (
    has_role(auth.uid(), 'swamiji'::app_role)
    AND EXISTS (
      SELECT 1 FROM events e
      JOIN profiles p ON p.organization_id = e.organization_id
      WHERE e.id = event_registrations.event_id
      AND p.user_id = auth.uid()
    )
  )
  OR EXISTS (
    SELECT 1 FROM events e
    WHERE e.id = event_registrations.event_id
    AND e.created_by = auth.uid()
  )
);