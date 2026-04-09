-- Fix infinite recursion in live_sessions RLS policies
-- Drop the problematic consolidated policy that references session_participants
DROP POLICY IF EXISTS "Users can view accessible sessions" ON live_sessions;

-- Create three separate, non-recursive SELECT policies

-- Policy 1: Public sessions and direct participants (swami or seeker)
CREATE POLICY "Public sessions and direct participants can view"
ON live_sessions
FOR SELECT
USING (
  session_type = 'public'
  OR auth.uid() = swami_id
  OR auth.uid() = seeker_id
);

-- Policy 2: Facilitators have full access
CREATE POLICY "Facilitators can view all sessions"
ON live_sessions
FOR SELECT
USING (
  has_role(auth.uid(), 'facilitator')
);

-- Policy 3: Organization admins can view sessions in their organization
CREATE POLICY "Org admins can view their org sessions"
ON live_sessions
FOR SELECT
USING (
  has_role(auth.uid(), 'organization_admin')
  AND (
    swami_id IN (
      SELECT user_id FROM profiles 
      WHERE organization_id IN (
        SELECT organization_id FROM profiles WHERE user_id = auth.uid()
      )
    )
    OR seeker_id IN (
      SELECT user_id FROM profiles 
      WHERE organization_id IN (
        SELECT organization_id FROM profiles WHERE user_id = auth.uid()
      )
    )
  )
);