-- Create organizations/mattas table
CREATE TABLE public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  location TEXT,
  founded_year INTEGER,
  contact_email TEXT,
  contact_phone TEXT,
  website TEXT,
  image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create swami_organizations table to link swamis to organizations
CREATE TABLE public.swami_organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  swami_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  position TEXT, -- Head Swami, Senior Swami, etc.
  is_primary BOOLEAN DEFAULT false,
  joined_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(swami_id, organization_id)
);

-- Enable RLS
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.swami_organizations ENABLE ROW LEVEL SECURITY;

-- Organizations policies (public read access)
CREATE POLICY "Anyone can view organizations" ON public.organizations
  FOR SELECT USING (true);

CREATE POLICY "Admins can manage organizations" ON public.organizations
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() AND user_type = 'admin'
    )
  );

-- Swami organizations policies
CREATE POLICY "Anyone can view swami organizations" ON public.swami_organizations
  FOR SELECT USING (true);

CREATE POLICY "Swamis can manage their organization links" ON public.swami_organizations
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = swami_id AND user_id = auth.uid() AND user_type IN ('swami', 'admin')
    )
  );

CREATE POLICY "Swamis can update their organization links" ON public.swami_organizations
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = swami_id AND user_id = auth.uid() AND user_type IN ('swami', 'admin')
    )
  );

-- Add trigger for updated_at
CREATE TRIGGER update_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Insert sample organizations
INSERT INTO public.organizations (name, description, location, founded_year, contact_email, website) VALUES
('Siddaganga Matha', 'Ancient spiritual institution dedicated to education and social service', 'Tumakuru, Karnataka', 1411, 'info@siddaganga.org', 'https://siddaganga.org'),
('Murugha Matha', 'Prominent Lingayat matha known for spiritual guidance and education', 'Chitradurga, Karnataka', 1400, 'contact@murughamatha.org', 'https://murughamatha.org'),
('Taralabalu Matha', 'Historic matha focusing on Veerashaiva philosophy and community service', 'Sirigere, Karnataka', 1650, 'info@taralabalu.org', 'https://taralabalu.org'),
('Kudalasangama', 'Sacred confluence and spiritual center of Basaveshwara', 'Bagalkot, Karnataka', 1150, 'contact@kudalasangama.org', 'https://kudalasangama.org'),
('Rambhapuri Matha', 'Traditional matha preserving ancient Veerashaiva traditions', 'Belagavi, Karnataka', 1500, 'info@rambhapuri.org', 'https://rambhapuri.org');