-- Create session_feedback table
CREATE TABLE public.session_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_request_id UUID REFERENCES public.session_requests(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    feedback_text TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    UNIQUE (session_request_id, user_id)
);

-- Enable RLS
ALTER TABLE public.session_feedback ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own feedback"
ON public.session_feedback
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can view feedback on sessions they participated in"
ON public.session_feedback
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.session_requests sr
        WHERE sr.id = session_feedback.session_request_id
        AND (sr.seeker_id = auth.uid() OR sr.swamiji_id = auth.uid())
    )
);

CREATE POLICY "Users can create feedback for completed sessions"
ON public.session_feedback
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
        SELECT 1 FROM public.session_requests sr
        WHERE sr.id = session_request_id
        AND sr.status = 'completed'
        AND (sr.seeker_id = auth.uid() OR sr.swamiji_id = auth.uid())
    )
);

-- Add follow-up recommendations to session_requests
ALTER TABLE public.session_requests
ADD COLUMN follow_up_notes TEXT,
ADD COLUMN next_session_recommendation TEXT;

-- Create view for session history with aggregated feedback
CREATE OR REPLACE VIEW public.session_history AS
SELECT 
    sr.*,
    seeker.full_name as seeker_name,
    seeker.email as seeker_email,
    swamiji.full_name as swamiji_name,
    swamiji.email as swamiji_email,
    AVG(sf.rating) as avg_rating,
    COUNT(sf.id) as feedback_count
FROM public.session_requests sr
LEFT JOIN public.profiles seeker ON sr.seeker_id = seeker.user_id
LEFT JOIN public.profiles swamiji ON sr.swamiji_id = swamiji.user_id
LEFT JOIN public.session_feedback sf ON sr.id = sf.session_request_id
WHERE sr.status IN ('completed', 'accepted')
GROUP BY sr.id, seeker.full_name, seeker.email, swamiji.full_name, swamiji.email;