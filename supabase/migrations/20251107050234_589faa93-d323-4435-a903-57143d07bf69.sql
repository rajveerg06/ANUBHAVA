-- Add policy to allow viewing private sessions if user is a participant
-- This avoids recursion by checking session_participants directly without nested queries

CREATE POLICY "Participants can view their sessions"
ON public.live_sessions
FOR SELECT
TO authenticated
USING (
  -- User is a participant in this session
  id IN (
    SELECT session_id 
    FROM session_participants 
    WHERE participant_id = auth.uid()
    AND left_at IS NULL
  )
);