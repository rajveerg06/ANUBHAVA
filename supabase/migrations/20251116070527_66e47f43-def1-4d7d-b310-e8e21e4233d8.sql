-- Phase 2: Database Schema Changes for Sessions Architecture Restructure

-- ============================================================================
-- 2.1 Create private_sessions table for seeker-initiated consultations
-- ============================================================================

CREATE TABLE public.private_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Participants
  seeker_id UUID NOT NULL,
  swami_id UUID NOT NULL,
  
  -- Session Details
  title TEXT NOT NULL,
  description TEXT,
  preferred_datetime TIMESTAMPTZ,
  scheduled_at TIMESTAMPTZ,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  
  -- Status Management
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'scheduled', 'active', 'completed', 'rejected', 'cancelled')),
  accepted_at TIMESTAMPTZ,
  rejected_reason TEXT,
  
  -- LiveKit Integration
  livekit_room_id TEXT UNIQUE,
  recording_url TEXT,
  recording_status TEXT DEFAULT 'not_started' CHECK (recording_status IN ('not_started', 'recording', 'processing', 'uploaded', 'failed')),
  
  -- Follow-up
  follow_up_notes TEXT,
  next_session_recommendation TEXT,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_private_sessions_seeker ON private_sessions(seeker_id);
CREATE INDEX idx_private_sessions_swami ON private_sessions(swami_id);
CREATE INDEX idx_private_sessions_status ON private_sessions(status);
CREATE INDEX idx_private_sessions_scheduled ON private_sessions(scheduled_at);

-- Add update trigger
CREATE TRIGGER update_private_sessions_updated_at
  BEFORE UPDATE ON private_sessions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Enable RLS
ALTER TABLE public.private_sessions ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2.2 Create RLS Policies for private_sessions
-- ============================================================================

-- Seekers can create session requests
CREATE POLICY "Seekers can create private session requests"
ON private_sessions FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = seeker_id 
  AND has_role(auth.uid(), 'seeker'::app_role)
  AND status = 'pending'
);

-- Seekers can view their own requests
CREATE POLICY "Seekers can view their private sessions"
ON private_sessions FOR SELECT
TO authenticated
USING (auth.uid() = seeker_id);

-- Seekers can update pending requests
CREATE POLICY "Seekers can update their pending requests"
ON private_sessions FOR UPDATE
TO authenticated
USING (auth.uid() = seeker_id AND status = 'pending');

-- Seekers can delete pending requests
CREATE POLICY "Seekers can delete their pending requests"
ON private_sessions FOR DELETE
TO authenticated
USING (auth.uid() = seeker_id AND status = 'pending');

-- Swamijis can view requests assigned to them
CREATE POLICY "Swamijis can view their assigned sessions"
ON private_sessions FOR SELECT
TO authenticated
USING (auth.uid() = swami_id);

-- Swamijis can update their assigned sessions
CREATE POLICY "Swamijis can update their sessions"
ON private_sessions FOR UPDATE
TO authenticated
USING (auth.uid() = swami_id);

-- Org admins can view sessions in their org
CREATE POLICY "Org admins can view their org private sessions"
ON private_sessions FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'organization_admin'::app_role)
  AND (
    swami_id IN (
      SELECT user_id FROM profiles 
      WHERE organization_id IN (
        SELECT organization_id FROM profiles WHERE user_id = auth.uid()
      )
    )
  )
);

-- Org admins can update sessions in their org
CREATE POLICY "Org admins can update their org private sessions"
ON private_sessions FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'organization_admin'::app_role)
  AND (
    swami_id IN (
      SELECT user_id FROM profiles 
      WHERE organization_id IN (
        SELECT organization_id FROM profiles WHERE user_id = auth.uid()
      )
    )
  )
);

-- Facilitators have full access
CREATE POLICY "Facilitators can manage all private sessions"
ON private_sessions FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'facilitator'::app_role))
WITH CHECK (has_role(auth.uid(), 'facilitator'::app_role));

-- ============================================================================
-- 2.3 Update events table for LiveKit support
-- ============================================================================

-- Add LiveKit fields to events table
ALTER TABLE public.events
ADD COLUMN livekit_room_id TEXT UNIQUE,
ADD COLUMN recording_url TEXT,
ADD COLUMN recording_status TEXT DEFAULT 'not_started' CHECK (recording_status IN ('not_started', 'recording', 'processing', 'uploaded', 'failed')),
ADD COLUMN is_live BOOLEAN DEFAULT FALSE,
ADD COLUMN live_started_at TIMESTAMPTZ,
ADD COLUMN live_ended_at TIMESTAMPTZ;

-- Add indexes for live events
CREATE INDEX idx_events_is_live ON events(is_live) WHERE is_live = true;
CREATE INDEX idx_events_livekit_room ON events(livekit_room_id) WHERE livekit_room_id IS NOT NULL;

-- ============================================================================
-- 2.4 Update RLS Policies for events (add swamiji capabilities)
-- ============================================================================

-- Swamijis can create live events
CREATE POLICY "Swamijis can create live events"
ON events FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'swamiji'::app_role)
  AND created_by = auth.uid()
  AND is_virtual = true
);

-- Swamijis can update their live events
CREATE POLICY "Swamijis can update their live events"
ON events FOR UPDATE
TO authenticated
USING (
  created_by = auth.uid()
  AND has_role(auth.uid(), 'swamiji'::app_role)
);

-- Swamijis can delete their own events
CREATE POLICY "Swamijis can delete their live events"
ON events FOR DELETE
TO authenticated
USING (
  created_by = auth.uid()
  AND has_role(auth.uid(), 'swamiji'::app_role)
);