-- Part 1: Fix Private Events Visibility - Update RLS Policy
-- Drop existing policy
DROP POLICY IF EXISTS "Anyone can view accessible events" ON public.events;

-- Create new policy that allows same-organization users to view private events
CREATE POLICY "Anyone can view accessible events"
ON public.events
FOR SELECT
USING (
  (is_private = false) OR 
  (requested_by = auth.uid()) OR 
  (created_by = auth.uid()) OR 
  has_role(auth.uid(), 'facilitator'::app_role) OR 
  (has_role(auth.uid(), 'organization_admin'::app_role) AND (organization_id IN (
    SELECT profiles.organization_id FROM profiles WHERE profiles.user_id = auth.uid()
  ))) OR
  -- NEW: Allow users to view events from their organization (including private events)
  (organization_id IS NOT NULL AND organization_id IN (
    SELECT profiles.organization_id FROM profiles WHERE profiles.user_id = auth.uid()
  ))
);

-- Part 2: Create Trigger for Event Creation Notifications
-- Create trigger function that calls notify-event-created edge function
CREATE OR REPLACE FUNCTION public.notify_on_event_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request_id bigint;
BEGIN
  -- Call the edge function to send notifications
  SELECT net.http_post(
    url := 'https://smhhqcajfxmbvvsuumyn.supabase.co/functions/v1/notify-event-created',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNtaGhxY2FqZnhtYnZ2c3V1bXluIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU4NTczMTksImV4cCI6MjA3MTQzMzMxOX0.iFFcDigK5fK3ToEMyQGvY_39XjkQvOaJ2F4Wk3VExk4'
    ),
    body := jsonb_build_object(
      'event_id', NEW.id::text,
      'title', NEW.title,
      'created_by', NEW.created_by::text,
      'organization_id', NEW.organization_id::text,
      'is_private', NEW.is_private,
      'event_type', NEW.event_type,
      'start_datetime', NEW.start_datetime::text
    )
  ) INTO v_request_id;
  
  RETURN NEW;
END;
$$;

-- Create trigger that fires after insert on events
DROP TRIGGER IF EXISTS trigger_notify_event_created ON public.events;
CREATE TRIGGER trigger_notify_event_created
  AFTER INSERT ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_event_created();