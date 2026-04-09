-- Add swamiji_id column to questions table
ALTER TABLE public.questions 
ADD COLUMN swamiji_id uuid REFERENCES public.profiles(user_id);

-- Add index for performance
CREATE INDEX idx_questions_swamiji_id ON public.questions(swamiji_id);

-- Migrate existing questions: assign to a random swamiji in their organization
UPDATE public.questions q
SET swamiji_id = (
  SELECT p.user_id 
  FROM public.profiles p
  INNER JOIN public.user_roles ur ON p.user_id = ur.user_id
  WHERE p.organization_id = q.organization_id 
    AND ur.role = 'swamiji'
  LIMIT 1
)
WHERE q.swamiji_id IS NULL 
  AND q.organization_id IS NOT NULL;

-- Drop overly permissive policy
DROP POLICY IF EXISTS "Swamijis can view questions to their org" ON public.questions;

-- Create proper privacy policy: Swamijis can ONLY see questions assigned to them
CREATE POLICY "Swamijis can view their assigned questions" 
ON public.questions
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'swamiji'::app_role) 
  AND swamiji_id = auth.uid()
);

-- Update the update policy to be more specific
DROP POLICY IF EXISTS "Swamis can update question status" ON public.questions;

CREATE POLICY "Swamijis can update their assigned questions" 
ON public.questions
FOR UPDATE
TO authenticated
USING (
  (has_role(auth.uid(), 'swamiji'::app_role) AND swamiji_id = auth.uid())
  OR has_role(auth.uid(), 'facilitator'::app_role)
)
WITH CHECK (
  (has_role(auth.uid(), 'swamiji'::app_role) AND swamiji_id = auth.uid())
  OR has_role(auth.uid(), 'facilitator'::app_role)
);