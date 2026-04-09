-- Allow facilitators to create and delete user profiles

-- INSERT policy for facilitators to create profiles
CREATE POLICY "Facilitators can create profiles"
ON profiles
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'facilitator'::app_role));

-- DELETE policy for facilitators to delete profiles
CREATE POLICY "Facilitators can delete profiles"
ON profiles
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'facilitator'::app_role));