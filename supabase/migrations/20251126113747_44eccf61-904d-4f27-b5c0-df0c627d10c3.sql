-- Allow anonymous users to view approved organizations for signup
CREATE POLICY "Anyone can view approved organizations"
ON public.organizations
FOR SELECT
TO anon
USING (status = 'approved');