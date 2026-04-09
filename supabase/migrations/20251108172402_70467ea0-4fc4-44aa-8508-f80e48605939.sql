-- Fix infinite recursion in live_sessions RLS policies
-- Drop all existing SELECT policies and recreate them in a non-conflicting way

DROP POLICY IF EXISTS "Facilitators can view all sessions" ON live_sessions;
DROP POLICY IF EXISTS "Hosts can view their sessions" ON live_sessions;
DROP POLICY IF EXISTS "Org admins can view their org sessions" ON live_sessions;
DROP POLICY IF EXISTS "Participants can view sessions they joined" ON live_sessions;
DROP POLICY IF EXISTS "Participants can view their sessions" ON live_sessions;
DROP POLICY IF EXISTS "Public sessions are viewable" ON live_sessions;
DROP POLICY IF EXISTS "Public sessions are viewable by authenticated users" ON live_sessions;
DROP POLICY IF EXISTS "Users can view their own sessions as host or seeker" ON live_sessions;

-- Create a single comprehensive SELECT policy that covers all cases
CREATE POLICY "Users can view accessible sessions"
ON live_sessions
FOR SELECT
USING (
  -- Public sessions are viewable by everyone
  session_type = 'public'
  OR
  -- Users can view sessions where they are host or seeker
  auth.uid() = swami_id
  OR
  auth.uid() = seeker_id
  OR
  -- Facilitators can view all sessions
  has_role(auth.uid(), 'facilitator')
  OR
  -- Org admins can view sessions in their organization (simplified without subquery recursion)
  (
    has_role(auth.uid(), 'organization_admin')
    AND EXISTS (
      SELECT 1 FROM profiles p1
      JOIN profiles p2 ON p1.organization_id = p2.organization_id
      WHERE p1.user_id = auth.uid()
      AND (p2.user_id = live_sessions.swami_id OR p2.user_id = live_sessions.seeker_id)
    )
  )
  OR
  -- Participants can view sessions they joined
  EXISTS (
    SELECT 1 FROM session_participants sp
    WHERE sp.session_id = live_sessions.id
    AND sp.participant_id = auth.uid()
    AND sp.left_at IS NULL
  )
);