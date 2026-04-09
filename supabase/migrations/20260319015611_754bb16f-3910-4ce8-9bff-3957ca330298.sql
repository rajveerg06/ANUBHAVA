-- Allow users to read responses on questions they own or responded to
CREATE POLICY "Users can view responses on their questions"
ON public.question_responses
FOR SELECT
TO authenticated
USING (
  responder_id = auth.uid()
  OR question_id IN (
    SELECT q.id FROM public.questions q WHERE q.user_id = auth.uid()
  )
  OR has_role(auth.uid(), 'swamiji'::app_role)
  OR has_role(auth.uid(), 'organization_admin'::app_role)
  OR has_role(auth.uid(), 'facilitator'::app_role)
);