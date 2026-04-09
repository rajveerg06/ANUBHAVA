-- Add RLS policy to allow users to view swamiji roles for dropdowns
CREATE POLICY "Users can view swamiji roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (role = 'swamiji'::app_role);