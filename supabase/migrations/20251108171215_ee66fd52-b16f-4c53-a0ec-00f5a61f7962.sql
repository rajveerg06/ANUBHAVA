-- Consolidate session tables - Part 2: Migrate data and update policies

-- Migrate existing session_requests data to live_sessions
INSERT INTO live_sessions (
  id,
  seeker_id,
  swami_id,
  title,
  description,
  session_type,
  scheduled_at,
  preferred_datetime,
  status,
  rejected_reason,
  accepted_at,
  livekit_room_id,
  follow_up_notes,
  next_session_recommendation,
  created_at,
  updated_at,
  duration_minutes,
  max_participants,
  recording_status
)
SELECT 
  id,
  seeker_id,
  swamiji_id as swami_id,
  title,
  description,
  session_type,
  COALESCE(preferred_datetime, created_at) as scheduled_at,
  preferred_datetime,
  status,
  rejected_reason,
  accepted_at,
  livekit_room_id,
  follow_up_notes,
  next_session_recommendation,
  created_at,
  updated_at,
  60 as duration_minutes,
  50 as max_participants,
  'not_started' as recording_status
FROM session_requests
ON CONFLICT (id) DO NOTHING;

-- Update RLS policies for live_sessions

DROP POLICY IF EXISTS "Users can view their own sessions as host or seeker" ON live_sessions;
DROP POLICY IF EXISTS "Public sessions are viewable by authenticated users" ON live_sessions;
DROP POLICY IF EXISTS "Participants can view sessions they joined" ON live_sessions;
DROP POLICY IF EXISTS "Org admins can view their org sessions" ON live_sessions;
DROP POLICY IF EXISTS "Facilitators can view all sessions" ON live_sessions;
DROP POLICY IF EXISTS "Seekers can create session requests" ON live_sessions;
DROP POLICY IF EXISTS "Swamis can create scheduled sessions" ON live_sessions;
DROP POLICY IF EXISTS "Hosts can update their sessions" ON live_sessions;
DROP POLICY IF EXISTS "Seekers can update their pending requests" ON live_sessions;
DROP POLICY IF EXISTS "Org admins can update their org sessions" ON live_sessions;
DROP POLICY IF EXISTS "Facilitators can update all sessions" ON live_sessions;
DROP POLICY IF EXISTS "Hosts can delete their sessions" ON live_sessions;
DROP POLICY IF EXISTS "Seekers can delete their pending requests" ON live_sessions;
DROP POLICY IF EXISTS "Facilitators can delete sessions" ON live_sessions;

-- SELECT policies
CREATE POLICY "Users can view their own sessions as host or seeker"
ON live_sessions FOR SELECT TO authenticated
USING (auth.uid() = swami_id OR auth.uid() = seeker_id);

CREATE POLICY "Public sessions are viewable by authenticated users"
ON live_sessions FOR SELECT TO authenticated
USING (session_type = 'public');

CREATE POLICY "Participants can view sessions they joined"
ON live_sessions FOR SELECT TO authenticated
USING (
  id IN (
    SELECT session_id FROM session_participants 
    WHERE participant_id = auth.uid() AND left_at IS NULL
  )
);

CREATE POLICY "Org admins can view their org sessions"
ON live_sessions FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'organization_admin') AND (
    swami_id IN (
      SELECT user_id FROM profiles 
      WHERE organization_id IN (SELECT organization_id FROM profiles WHERE user_id = auth.uid())
    ) OR seeker_id IN (
      SELECT user_id FROM profiles 
      WHERE organization_id IN (SELECT organization_id FROM profiles WHERE user_id = auth.uid())
    )
  )
);

CREATE POLICY "Facilitators can view all sessions"
ON live_sessions FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'facilitator'));

-- INSERT policies  
CREATE POLICY "Seekers can create session requests"
ON live_sessions FOR INSERT TO authenticated
WITH CHECK (auth.uid() = seeker_id AND has_role(auth.uid(), 'seeker') AND status = 'pending');

CREATE POLICY "Swamis can create scheduled sessions"
ON live_sessions FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = swami_id AND 
  (has_role(auth.uid(), 'swamiji') OR has_role(auth.uid(), 'facilitator')) AND 
  status IN ('scheduled', 'active')
);

-- UPDATE policies
CREATE POLICY "Hosts can update their sessions"
ON live_sessions FOR UPDATE TO authenticated
USING (auth.uid() = swami_id);

CREATE POLICY "Seekers can update their pending requests"
ON live_sessions FOR UPDATE TO authenticated
USING (auth.uid() = seeker_id AND status = 'pending');

CREATE POLICY "Org admins can update their org sessions"
ON live_sessions FOR UPDATE TO authenticated
USING (
  has_role(auth.uid(), 'organization_admin') AND
  swami_id IN (
    SELECT user_id FROM profiles 
    WHERE organization_id IN (SELECT organization_id FROM profiles WHERE user_id = auth.uid())
  )
);

CREATE POLICY "Facilitators can update all sessions"
ON live_sessions FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'facilitator'));

-- DELETE policies
CREATE POLICY "Hosts can delete their sessions"
ON live_sessions FOR DELETE TO authenticated
USING (auth.uid() = swami_id);

CREATE POLICY "Seekers can delete their pending requests"
ON live_sessions FOR DELETE TO authenticated
USING (auth.uid() = seeker_id AND status = 'pending');

CREATE POLICY "Facilitators can delete sessions"
ON live_sessions FOR DELETE TO authenticated
USING (has_role(auth.uid(), 'facilitator'));