
-- Allow authenticated users to SELECT their own participation records
CREATE POLICY "Users can view their own participation"
ON public.event_participants
FOR SELECT TO authenticated
USING (auth.uid() = participant_id);

-- Allow facilitators to view all participation records
CREATE POLICY "Facilitators can view all participation"
ON public.event_participants
FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'facilitator'::app_role));

-- Allow authenticated users to INSERT their own participation
CREATE POLICY "Users can insert their own participation"
ON public.event_participants
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = participant_id);
