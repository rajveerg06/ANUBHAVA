-- Allow users to view profiles of swamijis (for dropdowns and listings)
CREATE POLICY "Users can view swamiji profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_roles.user_id = profiles.user_id
    AND user_roles.role = 'swamiji'::app_role
  )
);