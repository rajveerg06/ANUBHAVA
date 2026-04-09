-- Add foreign key constraints to community tables for proper relationship inference

ALTER TABLE public.community_posts
ADD CONSTRAINT community_posts_user_id_fkey 
FOREIGN KEY (user_id) 
REFERENCES public.profiles(user_id) 
ON DELETE CASCADE;

ALTER TABLE public.community_responses
ADD CONSTRAINT community_responses_user_id_fkey 
FOREIGN KEY (user_id) 
REFERENCES public.profiles(user_id) 
ON DELETE CASCADE;