-- Fix infinite recursion in live_sessions RLS policies

-- Drop ALL existing SELECT policies on live_sessions to start fresh
DROP POLICY IF EXISTS "Users can view sessions they're registered for" ON public.live_sessions;
DROP POLICY IF EXISTS "Anyone can view public live sessions" ON public.live_sessions;
DROP POLICY IF EXISTS "Swamis can view their own sessions" ON public.live_sessions;
DROP POLICY IF EXISTS "Anyone can view public sessions" ON public.live_sessions;
DROP POLICY IF EXISTS "Authenticated users can view all sessions" ON public.live_sessions;

-- Create simplified, non-recursive policies

-- 1. Swamis/hosts can view their own sessions
CREATE POLICY "Hosts can view their sessions"
ON public.live_sessions
FOR SELECT
USING (auth.uid() = swami_id);

-- 2. All authenticated users can view public sessions
CREATE POLICY "Public sessions are viewable"
ON public.live_sessions
FOR SELECT
TO authenticated
USING (session_type = 'public');

-- Note: Private session access is controlled by:
-- 1. The host (covered by policy above)
-- 2. Application-level checks in the Session.tsx component
-- 3. LiveKit token generation which validates access