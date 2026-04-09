-- Phase 1: Database Cleanup & Finalization

-- 1.1 Drop old tables (clean slate)
DROP TABLE IF EXISTS live_sessions CASCADE;
DROP VIEW IF EXISTS session_history CASCADE;

-- 1.2 Add is_private column to events table
ALTER TABLE events
ADD COLUMN IF NOT EXISTS is_private BOOLEAN DEFAULT FALSE;

-- 1.2 Finalize events table schema
ALTER TABLE events
ADD COLUMN IF NOT EXISTS requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS request_status TEXT DEFAULT 'approved' CHECK (request_status IN ('pending', 'approved', 'rejected')),
ADD COLUMN IF NOT EXISTS rejected_reason TEXT;

-- Update event_type constraint
ALTER TABLE events DROP CONSTRAINT IF EXISTS events_event_type_check;
ALTER TABLE events ADD CONSTRAINT events_event_type_check 
CHECK (event_type IN ('workshop', 'retreat', 'meditation', 'group_session', 'live_session'));

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_events_requested_by ON events(requested_by);
CREATE INDEX IF NOT EXISTS idx_events_request_status ON events(request_status);
CREATE INDEX IF NOT EXISTS idx_events_is_private ON events(is_private);
CREATE INDEX IF NOT EXISTS idx_events_start_datetime ON events(start_datetime);

-- 1.3 Update RLS policies for events
DROP POLICY IF EXISTS "Seekers can request events" ON events;
DROP POLICY IF EXISTS "Seekers can view accessible events" ON events;
DROP POLICY IF EXISTS "Seekers can update their pending requests" ON events;
DROP POLICY IF EXISTS "Swamijis can create events" ON events;
DROP POLICY IF EXISTS "Swamijis can manage events" ON events;
DROP POLICY IF EXISTS "Anyone can view accessible events" ON events;
DROP POLICY IF EXISTS "Seekers can update pending event requests" ON events;
DROP POLICY IF EXISTS "Swamijis can update own events" ON events;
DROP POLICY IF EXISTS "Swamijis can approve event requests" ON events;
DROP POLICY IF EXISTS "Swamijis can delete own events" ON events;
DROP POLICY IF EXISTS "Anyone can view all events" ON events;

-- Seekers can request group sessions/workshops
CREATE POLICY "Seekers can request events"
ON events FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = requested_by 
  AND has_role(auth.uid(), 'seeker'::app_role)
  AND request_status = 'pending'
  AND event_type IN ('group_session', 'workshop')
);

-- Anyone can view public events OR their own requests OR events they're registered for
CREATE POLICY "Anyone can view accessible events"
ON events FOR SELECT
TO authenticated
USING (
  is_private = FALSE
  OR requested_by = auth.uid()
  OR created_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM event_registrations 
    WHERE event_id = events.id AND user_id = auth.uid()
  )
  OR has_role(auth.uid(), 'facilitator'::app_role)
  OR (
    has_role(auth.uid(), 'organization_admin'::app_role)
    AND organization_id IN (
      SELECT organization_id FROM profiles WHERE user_id = auth.uid()
    )
  )
);

-- Seekers can update their pending requests
CREATE POLICY "Seekers can update pending event requests"
ON events FOR UPDATE
TO authenticated
USING (
  auth.uid() = requested_by 
  AND request_status = 'pending'
);

-- Swamijis can create events directly (auto-approved)
CREATE POLICY "Swamijis can create events"
ON events FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = created_by
  AND has_role(auth.uid(), 'swamiji'::app_role)
);

-- Swamijis can update their own events
CREATE POLICY "Swamijis can update own events"
ON events FOR UPDATE
TO authenticated
USING (auth.uid() = created_by);

-- Swamijis can approve/reject seeker requests
CREATE POLICY "Swamijis can approve event requests"
ON events FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'swamiji'::app_role)
  AND request_status = 'pending'
  AND organization_id IN (
    SELECT organization_id FROM profiles WHERE user_id = auth.uid()
  )
);

-- Swamijis can delete their own events
CREATE POLICY "Swamijis can delete own events"
ON events FOR DELETE
TO authenticated
USING (auth.uid() = created_by);

-- 1.5 Rename and update related tables
ALTER TABLE session_participants RENAME TO event_participants;

-- Add session_type column
ALTER TABLE event_participants
ADD COLUMN IF NOT EXISTS session_type TEXT NOT NULL DEFAULT 'event' 
CHECK (session_type IN ('private_session', 'event'));

-- Update session_feedback
ALTER TABLE session_feedback
ADD COLUMN IF NOT EXISTS session_type TEXT NOT NULL DEFAULT 'event' 
CHECK (session_type IN ('private_session', 'event'));

-- Update session_logs
ALTER TABLE session_logs
ADD COLUMN IF NOT EXISTS session_type TEXT NOT NULL DEFAULT 'event' 
CHECK (session_type IN ('private_session', 'event'));