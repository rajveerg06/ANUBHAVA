
-- Drop the swami_organizations table as we're using profiles.organization_id for all users
-- This simplifies the architecture - swamijis are linked to organizations through profiles.organization_id

DROP TABLE IF EXISTS public.swami_organizations CASCADE;
