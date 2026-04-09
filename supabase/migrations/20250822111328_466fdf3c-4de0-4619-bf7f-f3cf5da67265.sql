-- Enable real-time updates for questions table
ALTER TABLE public.questions REPLICA IDENTITY FULL;

-- Add the questions table to the realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.questions;

-- Add columns for live session management if they don't exist
DO $$ 
BEGIN
    -- Add answered_at column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'questions' 
        AND column_name = 'answered_at'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.questions ADD COLUMN answered_at TIMESTAMP WITH TIME ZONE;
    END IF;

    -- Add priority_score column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'questions' 
        AND column_name = 'priority_score'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.questions ADD COLUMN priority_score INTEGER DEFAULT 0;
    END IF;

    -- Add session_id column if it doesn't exist (for linking questions to live sessions)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'questions' 
        AND column_name = 'session_id'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.questions ADD COLUMN session_id UUID REFERENCES public.sessions(id);
    END IF;
END $$;

-- Update status enum to include 'live' status if not present
DO $$
BEGIN
    -- Check if 'live' value exists in the status column
    -- This will add 'live' to existing enum values
    BEGIN
        ALTER TYPE question_status ADD VALUE 'live';
    EXCEPTION
        WHEN duplicate_object THEN 
            -- Value already exists, do nothing
            NULL;
    END;
END $$;

-- Create index for better performance on live questions queries
CREATE INDEX IF NOT EXISTS idx_questions_status_created_at ON public.questions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_questions_priority_score ON public.questions(priority_score DESC) WHERE priority_score > 0;
CREATE INDEX IF NOT EXISTS idx_questions_session_id ON public.questions(session_id) WHERE session_id IS NOT NULL;