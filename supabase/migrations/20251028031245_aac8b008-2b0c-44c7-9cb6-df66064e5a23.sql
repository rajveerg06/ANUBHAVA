-- Enable real-time for question_responses table
ALTER TABLE question_responses REPLICA IDENTITY FULL;

-- Add question_responses to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE question_responses;