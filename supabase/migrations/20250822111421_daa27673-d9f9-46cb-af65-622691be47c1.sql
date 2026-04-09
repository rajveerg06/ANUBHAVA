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

    -- Add ai_analysis column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'questions' 
        AND column_name = 'ai_analysis'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.questions ADD COLUMN ai_analysis TEXT;
    END IF;

    -- Add ai_analyzed_at column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'questions' 
        AND column_name = 'ai_analyzed_at'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.questions ADD COLUMN ai_analyzed_at TIMESTAMP WITH TIME ZONE;
    END IF;
END $$;

-- Update the status column to allow 'live' and 'answered' values
-- Since status is a text column, we can simply allow any text value
-- Add check constraint if needed for validation
DO $$
BEGIN
    -- Add a check constraint to validate status values
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE table_name = 'questions' 
        AND constraint_name = 'questions_status_check'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.questions 
        ADD CONSTRAINT questions_status_check 
        CHECK (status IN ('pending', 'live', 'answered', 'resolved'));
    END IF;
END $$;

-- Create policies for swamis to view and manage questions during live sessions
DO $$
BEGIN
    -- Check if policy exists before creating
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'questions' 
        AND policyname = 'Swamis can view questions during live sessions'
    ) THEN
        CREATE POLICY "Swamis can view questions during live sessions"
        ON public.questions 
        FOR SELECT 
        USING (
            EXISTS (
                SELECT 1 FROM profiles 
                WHERE profiles.user_id = auth.uid() 
                AND profiles.user_type IN ('swami', 'admin')
            )
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'questions' 
        AND policyname = 'Swamis can update question status'
    ) THEN
        CREATE POLICY "Swamis can update question status"
        ON public.questions 
        FOR UPDATE 
        USING (
            EXISTS (
                SELECT 1 FROM profiles 
                WHERE profiles.user_id = auth.uid() 
                AND profiles.user_type IN ('swami', 'admin')
            )
        );
    END IF;
END $$;

-- Create indexes for better performance on live questions queries
CREATE INDEX IF NOT EXISTS idx_questions_status_created_at ON public.questions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_questions_priority_score ON public.questions(priority_score DESC) WHERE priority_score > 0;
CREATE INDEX IF NOT EXISTS idx_questions_session_id ON public.questions(session_id) WHERE session_id IS NOT NULL;