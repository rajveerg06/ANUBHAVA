CREATE POLICY "Seekers can respond to their own questions"
ON public.question_responses
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = responder_id
  AND auth.uid() = (
    SELECT q.user_id FROM public.questions q WHERE q.id = question_responses.question_id
  )
);