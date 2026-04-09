-- Add status field to organizations table
ALTER TABLE public.organizations 
ADD COLUMN status text NOT NULL DEFAULT 'pending';

-- Add check constraint for valid statuses
ALTER TABLE public.organizations
ADD CONSTRAINT organizations_status_check 
CHECK (status IN ('pending', 'approved', 'rejected'));

-- Create index for better query performance
CREATE INDEX idx_organizations_status ON public.organizations(status);

-- Update existing organizations to approved status
UPDATE public.organizations SET status = 'approved';
