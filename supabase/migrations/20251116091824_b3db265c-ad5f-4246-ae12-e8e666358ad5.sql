-- Fix profiles RLS policies for organization admins
-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Facilitators can view all profiles" ON profiles;

-- Facilitators can view all profiles
CREATE POLICY "Facilitators can view all profiles"
ON profiles
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'facilitator'::app_role));

-- Org admins can only view profiles in their organization
CREATE POLICY "Org admins can view their org profiles"
ON profiles
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'organization_admin'::app_role)
  AND organization_id IN (
    SELECT organization_id FROM profiles WHERE user_id = auth.uid()
  )
);