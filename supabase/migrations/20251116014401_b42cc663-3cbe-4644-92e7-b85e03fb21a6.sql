-- Add RLS policies for facilitators to manage user roles

-- Allow facilitators to UPDATE any user role
CREATE POLICY "Facilitators can update all user roles"
ON public.user_roles
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'facilitator'::app_role))
WITH CHECK (has_role(auth.uid(), 'facilitator'::app_role));

-- Allow facilitators to DELETE any user role
CREATE POLICY "Facilitators can delete all user roles"
ON public.user_roles
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'facilitator'::app_role));