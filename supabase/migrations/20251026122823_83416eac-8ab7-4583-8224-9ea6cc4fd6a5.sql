-- Create profiles for existing users without profiles
INSERT INTO public.profiles (user_id, full_name, email, language_preference)
VALUES 
  ('a8c0bf5e-5c3a-4d47-a001-e58b63a47f25', 'Test Name', 'vikranthg02@gmail.com', 'english'),
  ('d9fc1481-e0fe-4a11-a513-fd22b2ed8cf1', 'vikranth', 'vikranth.gourishetty@gmail.com', 'english')
ON CONFLICT (user_id) DO NOTHING;

-- Create roles for these users based on their metadata
INSERT INTO public.user_roles (user_id, role)
VALUES 
  ('a8c0bf5e-5c3a-4d47-a001-e58b63a47f25', 'swamiji'::app_role),
  ('d9fc1481-e0fe-4a11-a513-fd22b2ed8cf1', 'seeker'::app_role)
ON CONFLICT (user_id, role) DO NOTHING;

-- Update handle_new_user function to only create profile when email is confirmed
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
  -- Only create profile if email is confirmed
  IF NEW.email_confirmed_at IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Extract role from metadata
  v_role := COALESCE(
    (NEW.raw_user_meta_data ->> 'role')::app_role,
    'seeker'::app_role
  );
  
  -- Extract organization_id from metadata
  v_org_id := (NEW.raw_user_meta_data ->> 'organization_id')::UUID;
  
  -- Insert profile (will only happen after email confirmation)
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
  )
  ON CONFLICT (user_id) DO NOTHING;
  
  -- Insert role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, v_role)
  ON CONFLICT (user_id, role) DO NOTHING;
  
  RETURN NEW;
END;
$function$;

-- Also trigger profile creation on email confirmation (UPDATE event)
DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;

CREATE TRIGGER on_auth_user_confirmed
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (NEW.email_confirmed_at IS NOT NULL AND OLD.email_confirmed_at IS NULL)
  EXECUTE FUNCTION public.handle_new_user();