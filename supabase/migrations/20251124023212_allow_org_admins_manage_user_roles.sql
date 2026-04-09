-- Allow organization admins to manage user roles in their organization
-- This enables org admins to create Swamiji accounts and assign roles

-- Policy for organization admins to insert roles for users in their organization
CREATE POLICY "Organization admins can insert roles for their org users"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'organization_admin'::app_role)
  AND user_id IN (
    SELECT p.user_id
    FROM public.profiles p
    WHERE p.organization_id IN (
      SELECT p2.organization_id
      FROM public.profiles p2
      WHERE p2.user_id = auth.uid()
    )
  )
);

-- Policy for organization admins to update roles for users in their organization
CREATE POLICY "Organization admins can update roles for their org users"
ON public.user_roles
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'organization_admin'::app_role)
  AND user_id IN (
    SELECT p.user_id
    FROM public.profiles p
    WHERE p.organization_id IN (
      SELECT p2.organization_id
      FROM public.profiles p2
      WHERE p2.user_id = auth.uid()
    )
  )
)
WITH CHECK (
  has_role(auth.uid(), 'organization_admin'::app_role)
  AND user_id IN (
    SELECT p.user_id
    FROM public.profiles p
    WHERE p.organization_id IN (
      SELECT p2.organization_id
      FROM public.profiles p2
      WHERE p2.user_id = auth.uid()
    )
  )
);

-- Policy for organization admins to delete roles for users in their organization
CREATE POLICY "Organization admins can delete roles for their org users"
ON public.user_roles
FOR DELETE
TO authenticated
USING (
  has_role(auth.uid(), 'organization_admin'::app_role)
  AND user_id IN (
    SELECT p.user_id
    FROM public.profiles p
    WHERE p.organization_id IN (
      SELECT p2.organization_id
      FROM public.profiles p2
      WHERE p2.user_id = auth.uid()
    )
  )
);

-- Also allow facilitators to manage roles (they have broader permissions)
CREATE POLICY "Facilitators can manage all user roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'facilitator'::app_role))
WITH CHECK (has_role(auth.uid(), 'facilitator'::app_role));