-- Drop the current overly permissive policy
DROP POLICY IF EXISTS "Anyone can view published events" ON public.events;

-- Create new policy: Users can only see events from their organization
CREATE POLICY "Users can view events from their organization"
ON public.events
FOR SELECT
TO authenticated
USING (
  -- Facilitators can see all events
  has_role(auth.uid(), 'facilitator'::app_role)
  OR
  -- Users can see events from their own organization
  (
    organization_id IN (
      SELECT organization_id
      FROM public.profiles
      WHERE user_id = auth.uid()
        AND organization_id IS NOT NULL
    )
  )
  OR
  -- Event creators can see their own events
  created_by = auth.uid()
);

-- Also update INSERT policy to ensure organization_id is set for non-facilitators
DROP POLICY IF EXISTS "Swamijis can create events" ON public.events;

CREATE POLICY "Swamijis can create events in their organization"
ON public.events
FOR INSERT
TO authenticated
WITH CHECK (
  (
    has_role(auth.uid(), 'swamiji'::app_role) 
    AND created_by = auth.uid()
    AND organization_id IN (
      SELECT organization_id
      FROM public.profiles
      WHERE user_id = auth.uid()
        AND organization_id IS NOT NULL
    )
  )
  OR
  -- Facilitators can create events for any organization
  has_role(auth.uid(), 'facilitator'::app_role)
);