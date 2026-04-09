-- Allow authenticated users to view Swamiji profiles
CREATE POLICY "Anyone can view swamiji profiles"
ON profiles
FOR SELECT
TO authenticated
USING (
  user_id IN (
    SELECT user_id 
    FROM user_roles 
    WHERE role = 'swamiji'
  )
);