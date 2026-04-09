-- Step 1: Update ALL RLS policies to use has_role instead of user_type

-- Update organizations table policy
DROP POLICY IF EXISTS "Admins can manage organizations" ON public.organizations;

CREATE POLICY "Admins can manage organizations" 
ON public.organizations 
FOR ALL 
USING (has_role(auth.uid(), 'facilitator'::app_role));

-- Drop existing policies that use user_type on questions table
DROP POLICY IF EXISTS "Swamis can view questions during live sessions" ON public.questions;
DROP POLICY IF EXISTS "Swamis can update question status" ON public.questions;

-- Recreate policies using has_role
CREATE POLICY "Swamis can view questions during live sessions" 
ON public.questions 
FOR SELECT 
USING (
  has_role(auth.uid(), 'swamiji'::app_role) OR 
  has_role(auth.uid(), 'facilitator'::app_role)
);

CREATE POLICY "Swamis can update question status" 
ON public.questions 
FOR UPDATE 
USING (
  has_role(auth.uid(), 'swamiji'::app_role) OR 
  has_role(auth.uid(), 'facilitator'::app_role)
);

-- Drop existing policy on sessions table
DROP POLICY IF EXISTS "Swamis can create sessions" ON public.sessions;

-- Recreate policy using has_role
CREATE POLICY "Swamis can create sessions" 
ON public.sessions 
FOR INSERT 
WITH CHECK (
  has_role(auth.uid(), 'swamiji'::app_role) OR 
  has_role(auth.uid(), 'facilitator'::app_role)
);

-- Drop existing policies on swami_organizations table
DROP POLICY IF EXISTS "Swamis can manage their organization links" ON public.swami_organizations;
DROP POLICY IF EXISTS "Swamis can update their organization links" ON public.swami_organizations;

-- Recreate policies using has_role
CREATE POLICY "Swamis can manage their organization links" 
ON public.swami_organizations 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = swami_organizations.swami_id 
    AND profiles.user_id = auth.uid()
  ) AND (
    has_role(auth.uid(), 'swamiji'::app_role) OR 
    has_role(auth.uid(), 'facilitator'::app_role)
  )
);

CREATE POLICY "Swamis can update their organization links" 
ON public.swami_organizations 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = swami_organizations.swami_id 
    AND profiles.user_id = auth.uid()
  ) AND (
    has_role(auth.uid(), 'swamiji'::app_role) OR 
    has_role(auth.uid(), 'facilitator'::app_role)
  )
);

-- Step 2: Update handle_new_user function to remove user_type
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role app_role;
  v_org_id UUID;
BEGIN
  -- Extract role from metadata
  v_role := COALESCE(
    (NEW.raw_user_meta_data ->> 'role')::app_role,
    'seeker'::app_role
  );
  
  -- Extract organization_id from metadata
  v_org_id := (NEW.raw_user_meta_data ->> 'organization_id')::UUID;
  
  -- Insert profile without user_type
  INSERT INTO public.profiles (
    user_id, 
    full_name, 
    email,
    language_preference,
    organization_id
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', 'User'),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'language_preference', 'english'),
    v_org_id
  );
  
  -- Insert role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, v_role);
  
  RETURN NEW;
END;
$function$;

-- Step 3: Drop user_type column from profiles
ALTER TABLE public.profiles DROP COLUMN user_type;