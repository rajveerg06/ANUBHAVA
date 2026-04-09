-- Create trigger function to auto-populate livekit_room_id on event creation
CREATE OR REPLACE FUNCTION before_insert_events_set_livekit_room()
RETURNS TRIGGER AS $$
BEGIN
  -- Auto-set livekit_room_id to event id if not provided
  IF NEW.livekit_room_id IS NULL THEN
    NEW.livekit_room_id = NEW.id::text;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to call the function before inserting events
CREATE TRIGGER set_livekit_room_id_on_insert
  BEFORE INSERT ON events
  FOR EACH ROW
  EXECUTE FUNCTION before_insert_events_set_livekit_room();

-- Backfill existing events with null livekit_room_id
UPDATE events 
SET livekit_room_id = id::text 
WHERE livekit_room_id IS NULL;