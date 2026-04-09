-- Drop the unused sessions table
-- This table was replaced by live_sessions and is no longer used
-- NOTE: session_logs table remains intact - we only remove the sessions table
DROP TABLE IF EXISTS public.sessions CASCADE;