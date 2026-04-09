-- Allow seekers to delete their own session requests
CREATE POLICY "Seekers can delete their own requests"
ON public.session_requests
FOR DELETE
TO authenticated
USING (auth.uid() = seeker_id AND status = 'pending');