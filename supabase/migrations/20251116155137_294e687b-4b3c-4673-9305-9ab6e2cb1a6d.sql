-- Fix search_path security issue in notify_on_event_created function
CREATE OR REPLACE FUNCTION public.notify_on_event_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
$function$;