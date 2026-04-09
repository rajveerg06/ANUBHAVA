-- Create session_logs table to track errors and events
CREATE TABLE public.session_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_request_id uuid REFERENCES public.session_requests(id) ON DELETE CASCADE NOT NULL,
  log_type text NOT NULL CHECK (log_type IN ('error', 'warning', 'info', 'connection_issue', 'quality_issue')),
  severity text NOT NULL DEFAULT 'low' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  message text NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  metadata jsonb,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.session_logs ENABLE ROW LEVEL SECURITY;

-- Create policies for session_logs
CREATE POLICY "Users can view logs for their sessions"
ON public.session_logs
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM session_requests sr
    WHERE sr.id = session_logs.session_request_id
    AND (sr.seeker_id = auth.uid() OR sr.swamiji_id = auth.uid())
  )
);

CREATE POLICY "Facilitators can view all session logs"
ON public.session_logs
FOR SELECT
USING (has_role(auth.uid(), 'facilitator'::app_role));

CREATE POLICY "Users can create logs for their sessions"
ON public.session_logs
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM session_requests sr
    WHERE sr.id = session_logs.session_request_id
    AND (sr.seeker_id = auth.uid() OR sr.swamiji_id = auth.uid())
  )
);

-- Create indexes for better query performance
CREATE INDEX idx_session_logs_session_id ON public.session_logs(session_request_id);
CREATE INDEX idx_session_logs_type ON public.session_logs(log_type);
CREATE INDEX idx_session_logs_severity ON public.session_logs(severity);
CREATE INDEX idx_session_logs_created_at ON public.session_logs(created_at DESC);
