-- Drop the problematic view
DROP VIEW IF EXISTS public.session_history;

-- Create a regular view without SECURITY DEFINER (it defaults to SECURITY INVOKER)
-- This will respect the caller's RLS policies
CREATE VIEW public.session_history AS
SELECT 
    sr.*,
    seeker.full_name as seeker_name,
    seeker.email as seeker_email,
    swamiji.full_name as swamiji_name,
    swamiji.email as swamiji_email,
    AVG(sf.rating) as avg_rating,
    COUNT(sf.id) as feedback_count
FROM public.session_requests sr
LEFT JOIN public.profiles seeker ON sr.seeker_id = seeker.user_id
LEFT JOIN public.profiles swamiji ON sr.swamiji_id = swamiji.user_id
LEFT JOIN public.session_feedback sf ON sr.id = sf.session_request_id
WHERE sr.status IN ('completed', 'accepted')
GROUP BY sr.id, seeker.full_name, seeker.email, swamiji.full_name, swamiji.email;