-- Create events table
CREATE TABLE public.events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    event_type TEXT NOT NULL DEFAULT 'workshop',
    start_datetime TIMESTAMP WITH TIME ZONE NOT NULL,
    end_datetime TIMESTAMP WITH TIME ZONE NOT NULL,
    location TEXT,
    is_virtual BOOLEAN DEFAULT false,
    virtual_link TEXT,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    max_attendees INTEGER,
    registration_required BOOLEAN DEFAULT false,
    status TEXT NOT NULL DEFAULT 'scheduled',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    CONSTRAINT valid_event_type CHECK (event_type IN ('workshop', 'satsang', 'meditation', 'ceremony', 'lecture', 'retreat', 'other')),
    CONSTRAINT valid_status CHECK (status IN ('scheduled', 'ongoing', 'completed', 'cancelled')),
    CONSTRAINT valid_datetime CHECK (end_datetime > start_datetime)
);

-- Create event_registrations table
CREATE TABLE public.event_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID REFERENCES public.events(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    registered_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    attendance_status TEXT DEFAULT 'registered',
    UNIQUE (event_id, user_id),
    CONSTRAINT valid_attendance CHECK (attendance_status IN ('registered', 'attended', 'cancelled'))
);

-- Enable RLS
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;

-- RLS Policies for events
CREATE POLICY "Anyone can view published events"
ON public.events
FOR SELECT
TO authenticated
USING (status != 'cancelled' OR created_by = auth.uid());

CREATE POLICY "Facilitators can manage all events"
ON public.events
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'facilitator'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'facilitator'::app_role));

CREATE POLICY "Org admins can manage their org events"
ON public.events
FOR ALL
TO authenticated
USING (
    public.has_role(auth.uid(), 'organization_admin'::app_role) AND
    organization_id IN (
        SELECT organization_id FROM public.profiles WHERE user_id = auth.uid()
    )
)
WITH CHECK (
    public.has_role(auth.uid(), 'organization_admin'::app_role) AND
    organization_id IN (
        SELECT organization_id FROM public.profiles WHERE user_id = auth.uid()
    )
);

CREATE POLICY "Swamijis can create events"
ON public.events
FOR INSERT
TO authenticated
WITH CHECK (
    public.has_role(auth.uid(), 'swamiji'::app_role) AND
    created_by = auth.uid()
);

CREATE POLICY "Swamijis can update their own events"
ON public.events
FOR UPDATE
TO authenticated
USING (created_by = auth.uid());

-- RLS Policies for event_registrations
CREATE POLICY "Users can view their own registrations"
ON public.event_registrations
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Event organizers can view all registrations"
ON public.event_registrations
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_registrations.event_id
        AND (
            e.created_by = auth.uid() OR
            public.has_role(auth.uid(), 'facilitator'::app_role) OR
            (public.has_role(auth.uid(), 'organization_admin'::app_role) AND
             e.organization_id IN (SELECT organization_id FROM public.profiles WHERE user_id = auth.uid()))
        )
    )
);

CREATE POLICY "Users can register for events"
ON public.event_registrations
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can cancel their registrations"
ON public.event_registrations
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- Triggers
CREATE TRIGGER update_events_updated_at
BEFORE UPDATE ON public.events
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime
ALTER TABLE public.events REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.events;

ALTER TABLE public.event_registrations REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.event_registrations;