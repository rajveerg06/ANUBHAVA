-- Create foreign key relationship between live_sessions and profiles
ALTER TABLE public.live_sessions 
ADD CONSTRAINT live_sessions_swami_id_fkey 
FOREIGN KEY (swami_id) REFERENCES auth.users(id);