-- Create session_requests table
CREATE TABLE public.session_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seeker_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    swamiji_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    session_type TEXT NOT NULL DEFAULT 'one_on_one',
    title TEXT NOT NULL,
    description TEXT,
    preferred_datetime TIMESTAMP WITH TIME ZONE,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    accepted_at TIMESTAMP WITH TIME ZONE,
    rejected_reason TEXT,
    livekit_room_id TEXT,
    CONSTRAINT valid_session_type CHECK (session_type IN ('one_on_one', 'group', 'open_forum')),
    CONSTRAINT valid_status CHECK (status IN ('pending', 'accepted', 'rejected', 'completed', 'cancelled'))
);

-- Enable RLS
ALTER TABLE public.session_requests ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Seekers can view their own requests"
ON public.session_requests
FOR SELECT
TO authenticated
USING (auth.uid() = seeker_id);

CREATE POLICY "Swamijis can view requests sent to them"
ON public.session_requests
FOR SELECT
TO authenticated
USING (auth.uid() = swamiji_id);

CREATE POLICY "Seekers can create session requests"
ON public.session_requests
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = seeker_id AND
    public.has_role(auth.uid(), 'seeker'::app_role)
);

CREATE POLICY "Seekers can update their own pending requests"
ON public.session_requests
FOR UPDATE
TO authenticated
USING (auth.uid() = seeker_id AND status = 'pending');

CREATE POLICY "Swamijis can update requests sent to them"
ON public.session_requests
FOR UPDATE
TO authenticated
USING (
    auth.uid() = swamiji_id AND
    public.has_role(auth.uid(), 'swamiji'::app_role)
);

-- Trigger for updated_at
CREATE TRIGGER update_session_requests_updated_at
BEFORE UPDATE ON public.session_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for session_requests
ALTER TABLE public.session_requests REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.session_requests;