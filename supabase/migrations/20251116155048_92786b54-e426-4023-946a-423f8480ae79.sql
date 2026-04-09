-- Recreate the trigger for event creation notifications
DROP TRIGGER IF EXISTS trigger_notify_event_created ON public.events;

CREATE TRIGGER trigger_notify_event_created
  AFTER INSERT ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_event_created();