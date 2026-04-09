-- Update events policies to include speakers

-- Drop and recreate the swamiji create policy to include speakers
DROP POLICY IF EXISTS "Swamijis can create events (permissive)" ON public.events;
CREATE POLICY "Swamijis and speakers can create events"
ON public.events
FOR INSERT
WITH CHECK (
  (has_role(auth.uid(), 'swamiji'::app_role) OR has_role(auth.uid(), 'speaker'::app_role))
  AND (created_by = auth.uid())
  AND ((organization_id IS NULL) OR (organization_id IN (
    SELECT profiles.organization_id
    FROM profiles
    WHERE profiles.user_id = auth.uid() AND profiles.organization_id IS NOT NULL
  )))
);

-- Drop and recreate swamiji update policies to include speakers
DROP POLICY IF EXISTS "Swamijis can update own events" ON public.events;
CREATE POLICY "Swamijis and speakers can update own events"
ON public.events
FOR UPDATE
USING (auth.uid() = created_by);

DROP POLICY IF EXISTS "Swamijis can update their live events" ON public.events;
CREATE POLICY "Swamijis and speakers can update their live events"
ON public.events
FOR UPDATE
USING ((created_by = auth.uid()) AND (has_role(auth.uid(), 'swamiji'::app_role) OR has_role(auth.uid(), 'speaker'::app_role)));

DROP POLICY IF EXISTS "Swamijis can update their own events" ON public.events;

DROP POLICY IF EXISTS "Swamijis can delete own events" ON public.events;
CREATE POLICY "Swamijis and speakers can delete own events"
ON public.events
FOR DELETE
USING (auth.uid() = created_by);

DROP POLICY IF EXISTS "Swamijis can delete their live events" ON public.events;
CREATE POLICY "Swamijis and speakers can delete their live events"
ON public.events
FOR DELETE
USING ((created_by = auth.uid()) AND (has_role(auth.uid(), 'swamiji'::app_role) OR has_role(auth.uid(), 'speaker'::app_role)));

DROP POLICY IF EXISTS "Swamijis can approve event requests" ON public.events;
CREATE POLICY "Swamijis and speakers can approve event requests"
ON public.events
FOR UPDATE
USING (
  (has_role(auth.uid(), 'swamiji'::app_role) OR has_role(auth.uid(), 'speaker'::app_role))
  AND (request_status = 'pending'::text)
  AND (organization_id IN (
    SELECT profiles.organization_id
    FROM profiles
    WHERE profiles.user_id = auth.uid()
  ))
);

-- Update private_sessions policies to include speakers
DROP POLICY IF EXISTS "Swamijis can update their sessions" ON public.private_sessions;
CREATE POLICY "Swamijis and speakers can update their sessions"
ON public.private_sessions
FOR UPDATE
USING (auth.uid() = swami_id);

DROP POLICY IF EXISTS "Swamijis can view their assigned sessions" ON public.private_sessions;
CREATE POLICY "Swamijis and speakers can view their assigned sessions"
ON public.private_sessions
FOR SELECT
USING (auth.uid() = swami_id);

-- Update questions policies to include speakers
DROP POLICY IF EXISTS "Swamijis can update their assigned questions" ON public.questions;
CREATE POLICY "Swamijis and speakers can update their assigned questions"
ON public.questions
FOR UPDATE
USING (
  ((has_role(auth.uid(), 'swamiji'::app_role) OR has_role(auth.uid(), 'speaker'::app_role)) AND (swamiji_id = auth.uid()))
  OR has_role(auth.uid(), 'facilitator'::app_role)
)
WITH CHECK (
  ((has_role(auth.uid(), 'swamiji'::app_role) OR has_role(auth.uid(), 'speaker'::app_role)) AND (swamiji_id = auth.uid()))
  OR has_role(auth.uid(), 'facilitator'::app_role)
);

DROP POLICY IF EXISTS "Swamijis can view their assigned questions" ON public.questions;
CREATE POLICY "Swamijis and speakers can view their assigned questions"
ON public.questions
FOR SELECT
USING ((has_role(auth.uid(), 'swamiji'::app_role) OR has_role(auth.uid(), 'speaker'::app_role)) AND (swamiji_id = auth.uid()));

DROP POLICY IF EXISTS "Swamis can view questions during live sessions" ON public.questions;
CREATE POLICY "Swamis and speakers can view questions during live sessions"
ON public.questions
FOR SELECT
USING (
  has_role(auth.uid(), 'swamiji'::app_role)
  OR has_role(auth.uid(), 'speaker'::app_role)
  OR has_role(auth.uid(), 'facilitator'::app_role)
);

-- Update profiles policy to include speakers
DROP POLICY IF EXISTS "Anyone can view swamiji profiles" ON public.profiles;
CREATE POLICY "Anyone can view swamiji and speaker profiles"
ON public.profiles
FOR SELECT
USING (user_id IN (
  SELECT user_roles.user_id
  FROM user_roles
  WHERE user_roles.role = 'swamiji'::app_role OR user_roles.role = 'speaker'::app_role
));

-- Update user_roles policy to include speakers
DROP POLICY IF EXISTS "Users can view swamiji roles" ON public.user_roles;
CREATE POLICY "Users can view swamiji and speaker roles"
ON public.user_roles
FOR SELECT
USING (role = 'swamiji'::app_role OR role = 'speaker'::app_role);