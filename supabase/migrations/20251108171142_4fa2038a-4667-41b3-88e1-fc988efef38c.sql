-- Consolidate session tables - Part 1: Update constraints and add columns

-- First, drop the old check constraint on session_type
ALTER TABLE live_sessions DROP CONSTRAINT IF EXISTS live_sessions_session_type_check;

-- Add new check constraint to allow all session types
ALTER TABLE live_sessions 
  ADD CONSTRAINT live_sessions_session_type_check 
  CHECK (session_type IN ('public', 'private', 'one_on_one', 'group', 'open_forum'));

-- Add new columns to live_sessions to support request workflow
ALTER TABLE live_sessions
  ADD COLUMN IF NOT EXISTS seeker_id uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS request_status text DEFAULT 'scheduled',
  ADD COLUMN IF NOT EXISTS rejected_reason text,
  ADD COLUMN IF NOT EXISTS accepted_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS follow_up_notes text,
  ADD COLUMN IF NOT EXISTS next_session_recommendation text,
  ADD COLUMN IF NOT EXISTS preferred_datetime timestamp with time zone;

-- Add check constraint for the new status column
ALTER TABLE live_sessions
  ADD CONSTRAINT live_sessions_request_status_check 
  CHECK (request_status IN ('pending', 'accepted', 'rejected', 'scheduled', 'active', 'ended', 'completed', 'cancelled'));

-- Rename status to avoid confusion
ALTER TABLE live_sessions DROP COLUMN IF EXISTS status;
ALTER TABLE live_sessions RENAME COLUMN request_status TO status;

-- Make swami_id nullable for requests that haven't been assigned yet
ALTER TABLE live_sessions ALTER COLUMN swami_id DROP NOT NULL;

-- Create index for better query performance  
CREATE INDEX IF NOT EXISTS idx_live_sessions_seeker_id ON live_sessions(seeker_id);
CREATE INDEX IF NOT EXISTS idx_live_sessions_status ON live_sessions(status);
CREATE INDEX IF NOT EXISTS idx_live_sessions_scheduled_at ON live_sessions(scheduled_at);