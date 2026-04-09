-- Consolidate session tables - Part 3: Update dependent tables and cleanup

-- Update session_feedback table
ALTER TABLE session_feedback 
  DROP CONSTRAINT IF EXISTS session_feedback_session_request_id_fkey;

DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'session_feedback' AND column_name = 'session_request_id'
  ) THEN
    ALTER TABLE session_feedback RENAME COLUMN session_request_id TO session_id;
  END IF;
END $$;

ALTER TABLE session_feedback
  ADD CONSTRAINT session_feedback_session_id_fkey 
  FOREIGN KEY (session_id) REFERENCES live_sessions(id) ON DELETE CASCADE;

-- Update session_logs table
ALTER TABLE session_logs
  DROP CONSTRAINT IF EXISTS session_logs_session_request_id_fkey;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'session_logs' AND column_name = 'session_request_id'
  ) THEN
    ALTER TABLE session_logs RENAME COLUMN session_request_id TO session_id;
  END IF;
END $$;

ALTER TABLE session_logs
  ADD CONSTRAINT session_logs_session_id_fkey
  FOREIGN KEY (session_id) REFERENCES live_sessions(id) ON DELETE CASCADE;

-- Update RLS policies for session_feedback
DROP POLICY IF EXISTS "Users can create feedback for completed sessions" ON session_feedback;
CREATE POLICY "Users can create feedback for completed sessions"
ON session_feedback FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = user_id AND EXISTS (
    SELECT 1 FROM live_sessions ls
    WHERE ls.id = session_feedback.session_id
    AND ls.status = 'completed'
    AND (ls.seeker_id = auth.uid() OR ls.swami_id = auth.uid())
  )
);

DROP POLICY IF EXISTS "Users can view feedback on sessions they participated in" ON session_feedback;
CREATE POLICY "Users can view feedback on sessions they participated in"
ON session_feedback FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM live_sessions ls
    WHERE ls.id = session_feedback.session_id
    AND (ls.seeker_id = auth.uid() OR ls.swami_id = auth.uid())
  )
);

-- Update RLS policies for session_logs
DROP POLICY IF EXISTS "Users can create logs for their sessions" ON session_logs;
CREATE POLICY "Users can create logs for their sessions"
ON session_logs FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM live_sessions ls
    WHERE ls.id = session_logs.session_id
    AND (ls.seeker_id = auth.uid() OR ls.swami_id = auth.uid())
  )
);

DROP POLICY IF EXISTS "Users can view logs for their sessions" ON session_logs;
CREATE POLICY "Users can view logs for their sessions"
ON session_logs FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM live_sessions ls
    WHERE ls.id = session_logs.session_id
    AND (ls.seeker_id = auth.uid() OR ls.swami_id = auth.uid())
  )
);

-- Recreate session_history view
DROP VIEW IF EXISTS session_history;
CREATE VIEW session_history AS
SELECT 
  ls.id,
  ls.seeker_id,
  ls.swami_id,
  ls.preferred_datetime,
  ls.created_at,
  ls.updated_at,
  ls.accepted_at,
  ls.session_type,
  ls.title,
  ls.description,
  ls.status,
  ls.rejected_reason,
  ls.livekit_room_id,
  ls.follow_up_notes,
  ls.next_session_recommendation,
  seeker.full_name as seeker_name,
  seeker.email as seeker_email,
  swami.full_name as swamiji_name,
  swami.email as swamiji_email,
  AVG(sf.rating) as avg_rating,
  COUNT(sf.id) as feedback_count
FROM live_sessions ls
LEFT JOIN profiles seeker ON ls.seeker_id = seeker.user_id
LEFT JOIN profiles swami ON ls.swami_id = swami.user_id
LEFT JOIN session_feedback sf ON ls.id = sf.session_id
WHERE ls.status IN ('completed', 'cancelled')
GROUP BY 
  ls.id, ls.seeker_id, ls.swami_id, ls.preferred_datetime,
  ls.created_at, ls.updated_at, ls.accepted_at, ls.session_type,
  ls.title, ls.description, ls.status, ls.rejected_reason,
  ls.livekit_room_id, ls.follow_up_notes, ls.next_session_recommendation,
  seeker.full_name, seeker.email, swami.full_name, swami.email;

-- Drop the old session_requests table
DROP TABLE IF EXISTS session_requests CASCADE;

-- Add helpful comments
COMMENT ON TABLE live_sessions IS 'Unified table for all LiveKit video sessions including scheduled sessions and session requests';
COMMENT ON COLUMN live_sessions.seeker_id IS 'User who requested the session (null for host-created sessions)';
COMMENT ON COLUMN live_sessions.swami_id IS 'Host/Swami conducting the session (null for pending requests awaiting assignment)';
COMMENT ON COLUMN live_sessions.status IS 'Unified status: pending (awaiting approval), accepted (approved but not scheduled), rejected, scheduled (date/time set), active (in progress), ended (finished), completed (with feedback), cancelled';