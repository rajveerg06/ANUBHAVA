-- Add RLS policies for profiles table
CREATE POLICY "Users can view their own profile"
ON profiles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile"
ON profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Allow facilitators and org admins to view all profiles
CREATE POLICY "Facilitators can view all profiles"
ON profiles
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'facilitator'::app_role)
  OR has_role(auth.uid(), 'organization_admin'::app_role)
);