-- Allow users to delete their own questions
CREATE POLICY "Users can delete their own questions"
ON questions
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);