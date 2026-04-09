-- Add archived field to notifications table
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS archived BOOLEAN DEFAULT false;

-- Create index for better performance on archived queries
CREATE INDEX IF NOT EXISTS idx_notifications_archived_created 
ON notifications(archived, created_at);

-- Enable pg_cron extension for scheduled tasks
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Create function to archive old notifications
CREATE OR REPLACE FUNCTION archive_old_notifications()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE notifications
  SET archived = true
  WHERE archived = false
    AND created_at < NOW() - INTERVAL '30 days';
END;
$$;

-- Schedule the archival function to run daily at 2 AM
SELECT cron.schedule(
  'archive-old-notifications',
  '0 2 * * *', -- Daily at 2 AM
  $$
  SELECT archive_old_notifications();
  $$
);