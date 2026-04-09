-- Fix infinite recursion in profiles RLS policy
-- Drop the problematic recursive policy
DROP POLICY IF EXISTS "Org admins can view their org profiles" ON profiles;

-- Create a security definer function to get user's organization_id
CREATE OR REPLACE FUNCTION public.get_user_organization_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT organization_id FROM public.profiles WHERE user_id = _user_id;
$$;

-- Recreate the policy using the security definer function
CREATE POLICY "Org admins can view their org profiles"
ON profiles
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'organization_admin'::app_role)
  AND organization_id = get_user_organization_id(auth.uid())
);