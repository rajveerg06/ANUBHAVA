-- Fix security warning: Add search_path to trigger function
CREATE OR REPLACE FUNCTION before_insert_events_set_livekit_room()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Auto-set livekit_room_id to event id if not provided
  IF NEW.livekit_room_id IS NULL THEN
    NEW.livekit_room_id = NEW.id::text;
  END IF;
  RETURN NEW;
END;
$$;