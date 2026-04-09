-- Add policy to allow facilitators to view all user roles
CREATE POLICY "Facilitators can view all user roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'facilitator'::app_role));