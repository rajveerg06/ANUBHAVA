-- Drop both existing check constraints
ALTER TABLE events DROP CONSTRAINT IF EXISTS events_event_type_check;
ALTER TABLE events DROP CONSTRAINT IF EXISTS valid_event_type;

-- Create a single consolidated constraint with all event types
ALTER TABLE events ADD CONSTRAINT events_event_type_check 
CHECK (event_type IN (
  'workshop',
  'retreat', 
  'meditation',
  'group_session',
  'live_session',
  'satsang',
  'ceremony',
  'lecture',
  'other'
));