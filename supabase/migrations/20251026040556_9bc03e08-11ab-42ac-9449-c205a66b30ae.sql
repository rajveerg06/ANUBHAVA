-- Allow facilitators to update all profiles
CREATE POLICY "Facilitators can update all profiles"
ON public.profiles
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'facilitator'::app_role));

-- Allow facilitators to delete all profiles
CREATE POLICY "Facilitators can delete all profiles"
ON public.profiles
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'facilitator'::app_role));