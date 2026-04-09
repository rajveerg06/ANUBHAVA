-- Enable real-time for notifications table
ALTER TABLE notifications REPLICA IDENTITY FULL;

-- Add notifications to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;