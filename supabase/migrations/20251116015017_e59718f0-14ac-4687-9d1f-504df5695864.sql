-- Add INSERT policy for facilitators to manage user roles
CREATE POLICY "Facilitators can insert user roles"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'facilitator'::app_role));