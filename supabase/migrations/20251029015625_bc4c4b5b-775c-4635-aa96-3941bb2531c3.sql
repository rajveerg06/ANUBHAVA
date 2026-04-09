-- Add facilitator super admin policies for session_requests
-- Facilitators can view all session requests
CREATE POLICY "Facilitators can view all session requests"
ON session_requests
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'facilitator'::app_role));

-- Facilitators can update all session requests
CREATE POLICY "Facilitators can update all session requests"
ON session_requests
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'facilitator'::app_role))
WITH CHECK (has_role(auth.uid(), 'facilitator'::app_role));

-- Facilitators can delete all session requests
CREATE POLICY "Facilitators can delete all session requests"
ON session_requests
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'facilitator'::app_role));

-- Facilitators can create session requests
CREATE POLICY "Facilitators can create session requests"
ON session_requests
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'facilitator'::app_role));