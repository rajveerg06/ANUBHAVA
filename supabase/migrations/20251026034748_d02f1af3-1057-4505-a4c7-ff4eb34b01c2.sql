-- Allow facilitators to view all profiles
CREATE POLICY "Facilitators can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'facilitator'::app_role)
);