-- Allow users to view profiles of people they have sessions with
CREATE POLICY "Users can view profiles of session participants"
ON profiles
FOR SELECT
USING (
  -- Users can view profiles of anyone they have a session with (as swami or seeker)
  user_id IN (
    SELECT swami_id FROM live_sessions WHERE seeker_id = auth.uid()
    UNION
    SELECT seeker_id FROM live_sessions WHERE swami_id = auth.uid()
  )
);