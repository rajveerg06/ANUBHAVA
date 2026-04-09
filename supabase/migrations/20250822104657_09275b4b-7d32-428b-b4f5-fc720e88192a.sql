-- Create live_sessions table for video sessions
CREATE TABLE public.live_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  max_participants INTEGER NOT NULL DEFAULT 50,
  session_type TEXT NOT NULL CHECK (session_type IN ('public', 'private')) DEFAULT 'public',
  status TEXT NOT NULL CHECK (status IN ('scheduled', 'live', 'ended')) DEFAULT 'scheduled',
  swami_id UUID NOT NULL REFERENCES auth.users(id),
  livekit_room_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;

-- Create policies for live_sessions
CREATE POLICY "Anyone can view public live sessions" 
ON public.live_sessions 
FOR SELECT 
USING (session_type = 'public');

CREATE POLICY "Swamis can view their own sessions" 
ON public.live_sessions 
FOR SELECT 
USING (auth.uid() = swami_id);

CREATE POLICY "Swamis can create sessions" 
ON public.live_sessions 
FOR INSERT 
WITH CHECK (auth.uid() = swami_id);

CREATE POLICY "Swamis can update their own sessions" 
ON public.live_sessions 
FOR UPDATE 
USING (auth.uid() = swami_id);

CREATE POLICY "Swamis can delete their own sessions" 
ON public.live_sessions 
FOR DELETE 
USING (auth.uid() = swami_id);

-- Create session_participants table for tracking participants
CREATE TABLE public.session_participants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES auth.users(id),
  joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  left_at TIMESTAMP WITH TIME ZONE,
  is_moderator BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.session_participants ENABLE ROW LEVEL SECURITY;

-- Create policies for session_participants
CREATE POLICY "Users can view participants of sessions they can access" 
ON public.session_participants 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.live_sessions ls 
    WHERE ls.id = session_id 
    AND (ls.session_type = 'public' OR ls.swami_id = auth.uid() OR participant_id = auth.uid())
  )
);

CREATE POLICY "Users can join sessions" 
ON public.session_participants 
FOR INSERT 
WITH CHECK (
  auth.uid() = participant_id AND
  EXISTS (
    SELECT 1 FROM public.live_sessions ls 
    WHERE ls.id = session_id 
    AND (ls.session_type = 'public' OR ls.swami_id = auth.uid())
  )
);

CREATE POLICY "Users can update their own participation" 
ON public.session_participants 
FOR UPDATE 
USING (auth.uid() = participant_id);

-- Create trigger for automatic timestamp updates on live_sessions
CREATE TRIGGER update_live_sessions_updated_at
BEFORE UPDATE ON public.live_sessions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for better performance
CREATE INDEX idx_live_sessions_scheduled_at ON public.live_sessions(scheduled_at);
CREATE INDEX idx_live_sessions_swami_id ON public.live_sessions(swami_id);
CREATE INDEX idx_live_sessions_status ON public.live_sessions(status);
CREATE INDEX idx_session_participants_session_id ON public.session_participants(session_id);
CREATE INDEX idx_session_participants_participant_id ON public.session_participants(participant_id);