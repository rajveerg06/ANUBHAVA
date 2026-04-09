-- Add organization_id to questions table if not exists
ALTER TABLE public.questions 
ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id);

-- Create question_responses table
CREATE TABLE IF NOT EXISTS public.question_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  responder_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  response_text TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on question_responses
ALTER TABLE public.question_responses ENABLE ROW LEVEL SECURITY;

-- Allow anyone to view responses to questions they have access to
CREATE POLICY "Users can view responses to accessible questions"
ON public.question_responses
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.questions
    WHERE questions.id = question_responses.question_id
    AND (questions.user_id = auth.uid() OR questions.session_id IN (
      SELECT id FROM public.sessions WHERE created_by = auth.uid()
    ))
  )
  OR has_role(auth.uid(), 'swamiji'::app_role)
  OR has_role(auth.uid(), 'organization_admin'::app_role)
  OR has_role(auth.uid(), 'facilitator'::app_role)
);

-- Allow swamijis and org admins to create responses
CREATE POLICY "Swamijis and org admins can create responses"
ON public.question_responses
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = responder_id
  AND (
    has_role(auth.uid(), 'swamiji'::app_role)
    OR has_role(auth.uid(), 'organization_admin'::app_role)
  )
);

-- Allow responders to update their own responses
CREATE POLICY "Responders can update their own responses"
ON public.question_responses
FOR UPDATE
TO authenticated
USING (auth.uid() = responder_id)
WITH CHECK (auth.uid() = responder_id);

-- Allow responders to delete their own responses
CREATE POLICY "Responders can delete their own responses"
ON public.question_responses
FOR DELETE
TO authenticated
USING (auth.uid() = responder_id);

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION public.update_question_responses_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_question_responses_updated_at
  BEFORE UPDATE ON public.question_responses
  FOR EACH ROW
  EXECUTE FUNCTION public.update_question_responses_updated_at();

-- Update questions RLS to allow viewing questions by organization
DROP POLICY IF EXISTS "Users can view their own questions" ON public.questions;

CREATE POLICY "Users can view their own questions"
ON public.questions
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Org admins can view questions to their org"
ON public.questions
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'organization_admin'::app_role)
  AND organization_id IN (
    SELECT organization_id FROM public.profiles WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Swamijis can view questions to their org"
ON public.questions
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'swamiji'::app_role)
  AND organization_id IN (
    SELECT organization_id FROM public.profiles WHERE user_id = auth.uid()
  )
);