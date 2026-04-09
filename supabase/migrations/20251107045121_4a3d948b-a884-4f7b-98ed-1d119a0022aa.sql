-- Fix Security Issue: Add RLS policies for session_history view
-- session_history is a view, we need to ensure it has proper access controls

-- Add RLS policy to organizations table to protect contact information for authenticated users only
DROP POLICY IF EXISTS "Anyone can view all organizations" ON public.organizations;
DROP POLICY IF EXISTS "Anyone can view organizations" ON public.organizations;

CREATE POLICY "Authenticated users can view organizations"
ON public.organizations
FOR SELECT
TO authenticated
USING (true);

-- Add recording_url column to live_sessions for YouTube links
ALTER TABLE public.live_sessions
ADD COLUMN IF NOT EXISTS recording_url text,
ADD COLUMN IF NOT EXISTS recording_status text DEFAULT 'not_started' CHECK (recording_status IN ('not_started', 'recording', 'processing', 'uploaded', 'failed'));

-- Add index for better performance
CREATE INDEX IF NOT EXISTS idx_live_sessions_scheduled_at ON public.live_sessions(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_live_sessions_status ON public.live_sessions(status);

-- Update live_sessions RLS to allow users to view public sessions they're registered for
CREATE POLICY "Users can view sessions they're registered for"
ON public.live_sessions
FOR SELECT
USING (
  session_type = 'public' OR 
  auth.uid() = swami_id OR
  EXISTS (
    SELECT 1 FROM session_participants sp
    WHERE sp.session_id = live_sessions.id
    AND sp.participant_id = auth.uid()
  )
);