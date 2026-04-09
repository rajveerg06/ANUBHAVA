-- Drop the problematic policy that causes infinite recursion
DROP POLICY IF EXISTS "Users can view profiles of session participants" ON profiles;

-- Create a security definer function to check if users have sessions together
CREATE OR REPLACE FUNCTION public.has_session_with(_user_id uuid, _other_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM live_sessions
    WHERE (swami_id = _user_id AND seeker_id = _other_user_id)
       OR (seeker_id = _user_id AND swami_id = _other_user_id)
  )
$$;

-- Recreate the policy using the security definer function
CREATE POLICY "Users can view profiles of session participants"
ON profiles
FOR SELECT
USING (
  public.has_session_with(auth.uid(), user_id)
);