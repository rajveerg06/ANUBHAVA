import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandItem } from '@/components/ui/command';
import { useToast } from '@/hooks/use-toast';
import { X, ChevronsUpDown, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { convertLocalToUTC, getLocalDateTimeInput, getUserTimeZoneDisplay } from '@/lib/utils';

interface EventFormProps {
  onSuccess?: (createdEventId?: string) => void;
  eventId?: string;
  showHeader?: boolean;
  organizationId?: string;
  useMultiSelect?: boolean;
}

const CREATE_EVENT_DRAFT_KEY = 'event-form-create-draft-v1';
const INITIAL_FORM_DATA = {
  title: '',
  description: '',
  event_type: 'workshop',
  start_datetime: '',
  end_datetime: '',
  organization_id: '',
  max_attendees: '',
  registration_required: false,
};

export function EventForm({ onSuccess, eventId, showHeader = false, organizationId, useMultiSelect }: EventFormProps) {
  // Render counter
  const renderCountRef = useRef(0);
  renderCountRef.current++;
  console.log(`[EventForm] Render #${renderCountRef.current}`, { eventId, organizationId });

  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [selectedSwamijis, setSelectedSwamijis] = useState<string[]>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0 });
  const dropdownRef = useRef<HTMLDivElement>(null);
  const organizationIdSetRef = useRef(false);
  const previousOrganizationIdRef = useRef<string>('');
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM_DATA);

  const clearCreateDraft = React.useCallback(() => {
    if (eventId) return;
    try {
      sessionStorage.removeItem(CREATE_EVENT_DRAFT_KEY);
    } catch {
      // Ignore storage errors in restricted browser modes.
    }
  }, [eventId]);

  const resetCreateForm = React.useCallback(() => {
    if (eventId) return;
    setSelectedSwamijis([]);
    setPopoverOpen(false);
    setIsDropdownOpen(false);
    organizationIdSetRef.current = false;
    setFormData(INITIAL_FORM_DATA);
  }, [eventId]);

  // Restore create-event draft after remounts (e.g., tab focus or parent rerender).
  React.useEffect(() => {
    if (eventId) return;
    try {
      const rawDraft = sessionStorage.getItem(CREATE_EVENT_DRAFT_KEY);
      if (!rawDraft) return;

      const draft = JSON.parse(rawDraft) as {
        formData?: Partial<typeof formData>;
        selectedSwamijis?: string[];
      };

      if (draft.formData) {
        setFormData(prev => ({ ...prev, ...draft.formData }));
      }
      if (Array.isArray(draft.selectedSwamijis)) {
        setSelectedSwamijis(draft.selectedSwamijis);
      }
    } catch {
      // Ignore invalid JSON or storage read errors.
    }
  }, [eventId]);

  // Persist create-event draft so user input survives tab switches and remounts.
  React.useEffect(() => {
    if (eventId) return;
    try {
      sessionStorage.setItem(
        CREATE_EVENT_DRAFT_KEY,
        JSON.stringify({ formData, selectedSwamijis })
      );
    } catch {
      // Ignore storage quota/permission errors.
    }
  }, [eventId, formData, selectedSwamijis]);

  // Add logging for mount/unmount and prop changes
  React.useEffect(() => {
    console.log('[EventForm] Mounted or props changed', { eventId, organizationId, showHeader, useMultiSelect });
    return () => {
      console.log('[EventForm] Unmounting', { eventId, organizationId });
    };
  }, [eventId, organizationId, showHeader, useMultiSelect]);

  // Add logging for form data changes
  React.useEffect(() => {
    console.log('[EventForm] Form data changed:', { 
      title: formData.title, 
      organization_id: formData.organization_id,
      event_type: formData.event_type 
    });
  }, [formData]);

  // Add logging for selected swamijis changes
  React.useEffect(() => {
    console.log('[EventForm] Selected swamijis changed:', selectedSwamijis);
  }, [selectedSwamijis]);

  // Get user's organization and role
  const { data: userProfile } = useQuery({
    queryKey: ['user-profile-org'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const [profileRes, roleRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('organization_id')
          .eq('user_id', user.id)
          .single(),
        supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id)
          .single()
      ]);

      return {
        organization_id: profileRes.data?.organization_id,
        role: roleRes.data?.role
      };
    }
  });

  React.useEffect(() => {
    if (userProfile) {
      console.log('[EventForm] User profile loaded:', userProfile);
    }
  }, [userProfile]);

  const { data: organizations = [] } = useQuery({
    queryKey: ['organizations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('organizations')
        .select('id, name')
        .order('name');
      if (error) throw error;
      return data || [];
    }
  });

  React.useEffect(() => {
    if (organizations.length > 0) {
      console.log('[EventForm] Organizations loaded:', organizations.length);
    }
  }, [organizations]);

  // Fetch swamijis for the selected organization
  const { data: swamijis = [] } = useQuery({
    queryKey: ['org-swamijis', formData.organization_id],
    queryFn: async () => {
      console.log('[EventForm] Fetching swamijis for org:', formData.organization_id);
      if (!formData.organization_id) return [];
      
      // Get all profiles in the organization
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .eq('organization_id', formData.organization_id);
      
      if (!profiles || profiles.length === 0) return [];
      
      const userIds = profiles.map(p => p.user_id);
      
      // Get users with swamiji role
      const { data: roles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'swamiji')
        .in('user_id', userIds);
      
      if (!roles || roles.length === 0) return [];
      
      const swamijiUserIds = new Set(roles.map(r => r.user_id));
      
      // Filter profiles to only include swamijis
      return profiles.filter(p => swamijiUserIds.has(p.user_id));
    },
    enabled: !!formData.organization_id,
    // Keep this selector visually stable during tab switches/remounts.
    placeholderData: (previousData) => previousData ?? [],
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });

  React.useEffect(() => {
    if (swamijis.length > 0) {
      console.log('[EventForm] Swamijis loaded for org:', { org_id: formData.organization_id, count: swamijis.length });
    }
  }, [swamijis, formData.organization_id]);

  // Load existing event data for editing
  const { data: existingEvent } = useQuery({
    queryKey: ['event', eventId],
    queryFn: async () => {
      if (!eventId) return null;
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!eventId
  });

  // Set form data when editing an existing event
  React.useEffect(() => {
    if (existingEvent && eventId) {
      setFormData({
        title: existingEvent.title || '',
        description: existingEvent.description?.split('\n\n[VIDEO_SESSION_COHOSTS:')[0] || '', // Remove cohost metadata
        event_type: existingEvent.event_type || 'workshop',
        start_datetime: existingEvent.start_datetime ? getLocalDateTimeInput(existingEvent.start_datetime) : '',
        end_datetime: existingEvent.end_datetime ? getLocalDateTimeInput(existingEvent.end_datetime) : '',
        organization_id: existingEvent.organization_id || '',
        max_attendees: existingEvent.max_attendees?.toString() || '',
        registration_required: existingEvent.registration_required || false,
      });

      // Extract cohosts from description
      const cohostMatch = existingEvent.description?.match(/\[VIDEO_SESSION_COHOSTS: ([^\]]+)\]/);
      if (cohostMatch) {
        setSelectedSwamijis(cohostMatch[1].split(', '));
      }
    }
  }, [existingEvent, eventId]);

  // Auto-select swamiji if only one exists
  React.useEffect(() => {
    if (swamijis.length === 1 && selectedSwamijis.length === 0) {
      setSelectedSwamijis([swamijis[0].user_id]);
    }
  }, [swamijis, selectedSwamijis.length]);

  // Close swamiji popover when organization changes
  React.useEffect(() => {
    const previousOrganizationId = previousOrganizationIdRef.current;
    const currentOrganizationId = formData.organization_id || '';

    // Close the swamiji popover only when organization actually changes.
    if (previousOrganizationId && previousOrganizationId !== currentOrganizationId) {
      console.log('[EventForm] Organization changed, closing swamiji popover');
      setPopoverOpen(false);
    }

    previousOrganizationIdRef.current = currentOrganizationId;
  }, [formData.organization_id]);

  // Auto-set organization_id from prop or user's profile
  React.useEffect(() => {
    if (organizationId && !formData.organization_id && !organizationIdSetRef.current) {
      setFormData(prev => ({ ...prev, organization_id: organizationId }));
      organizationIdSetRef.current = true;
    } else if (userProfile?.organization_id && !formData.organization_id && !organizationIdSetRef.current) {
      setFormData(prev => ({ ...prev, organization_id: userProfile.organization_id }));
      organizationIdSetRef.current = true;
    }
  }, [organizationId, userProfile, formData.organization_id]);

  // Close dropdown when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      const dropdown = document.querySelector('.multi-select-dropdown');
      const portalDropdown = document.querySelector('.portal-dropdown');
      
      if (isDropdownOpen && dropdown && !dropdown.contains(target) && (!portalDropdown || !portalDropdown.contains(target))) {
        setIsDropdownOpen(false);
      }
    };

    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isDropdownOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    console.log('[EventForm] handleSubmit called', { 
      formData, 
      selectedSwamijis,
      organizationId,
      userRole: userProfile?.role 
    });
    
    // Prevent seekers from creating events
    if (userProfile?.role === 'seeker') {
      toast({
        title: "Access Denied",
        description: "Seekers cannot create events",
        variant: "destructive",
      });
      return;
    }
    
    // Validate that at least one swamiji is selected
    if (selectedSwamijis.length === 0) {
      toast({
        title: "Validation Error",
        description: "Please select at least one Swamiji as co-host",
        variant: "destructive",
      });
      return;
    }

    // Validate that organization_id is set
    if (!formData.organization_id) {
      toast({
        title: "Validation Error",
        description: "Organization is required",
        variant: "destructive",
      });
      return;
    }

    // Validate datetime fields
    if (!formData.start_datetime || !formData.end_datetime) {
      toast({
        title: "Validation Error",
        description: "Start date and end date are required",
        variant: "destructive",
      });
      return;
    }

    // Validate that end_datetime is after start_datetime
    const startUTC = convertLocalToUTC(formData.start_datetime);
    const endUTC = convertLocalToUTC(formData.end_datetime);

    // Validate that start datetime is not in the past
    if (startUTC <= new Date()) {
      toast({
        title: "Invalid Date",
        description: "Event start date cannot be in the past. Please select a future date and time.",
        variant: "destructive",
      });
      return;
    }

    if (endUTC <= startUTC) {
      const startFormatted = new Date(startUTC).toLocaleString();
      const endFormatted = new Date(endUTC).toLocaleString();
      toast({
        title: "Invalid Time Range",
        description: `End time (${endFormatted}) must be after start time (${startFormatted})`,
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Generate LiveKit room ID for new events (for live sessions)
      const roomId = eventId ? undefined : `event-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // Prepare description with cohosts metadata (only if swamijis are selected)
      let eventDescription = formData.description;
      if (selectedSwamijis.length > 0) {
        const coHostNames = selectedSwamijis
          .map(swamijiId => swamijis.find((s: any) => s.user_id === swamijiId)?.full_name)
          .filter(Boolean)
          .join(', ');
        eventDescription = `${formData.description}\n\n[VIDEO_SESSION_COHOSTS: ${selectedSwamijis.join(',')}]\n[COHOST_NAMES: ${coHostNames}]`;
      }

      const eventData = {
        ...formData,
        start_datetime: formData.start_datetime ? convertLocalToUTC(formData.start_datetime).toISOString() : null,
        end_datetime: formData.end_datetime ? convertLocalToUTC(formData.end_datetime).toISOString() : null,
        description: eventDescription,
        created_by: user.id,
        organization_id: formData.organization_id || null,
        max_attendees: formData.max_attendees ? parseInt(formData.max_attendees) : null,
        ...(roomId && { livekit_room_id: roomId }),
      };

      let createdEventId: string | undefined;
      if (eventId) {
        const { error } = await supabase.from('events').update(eventData).eq('id', eventId);
        if (error) throw error;
        createdEventId = eventId;
        console.log('[EventForm] Event updated, createdEventId:', createdEventId);
      } else {
        const { data, error } = await supabase.from('events').insert(eventData).select('id');
        if (error) throw error;
        createdEventId = data?.[0]?.id;
        console.log('[EventForm] Event created, createdEventId:', createdEventId);
      }

      // Create notifications for selected swamijis and all seekers in organization (only for new events, not updates)
      if (!eventId) {
        try {
          const notifications: any[] = [];

          // Add notifications for selected swamijis
          if (selectedSwamijis.length > 0) {
            notifications.push(
              ...selectedSwamijis.map(swamijiId => ({
                user_id: swamijiId,
                type: 'event_created',
                title: 'New Event Created',
                message: `You have been assigned as a co-host for the event: ${formData.title}`,
                related_id: formData.title,
                read: false,
              }))
            );
          }

          // Fetch all seekers in the organization and create notifications for them
          if (formData.organization_id) {
            try {
              // Get all profiles in the organization
              const { data: orgProfiles } = await supabase
                .from('profiles')
                .select('user_id')
                .eq('organization_id', formData.organization_id);

              if (orgProfiles && orgProfiles.length > 0) {
                const orgUserIds = orgProfiles.map(p => p.user_id);

                // Get users with seeker role
                const { data: seekerRoles } = await supabase
                  .from('user_roles')
                  .select('user_id')
                  .eq('role', 'seeker')
                  .in('user_id', orgUserIds);

                if (seekerRoles && seekerRoles.length > 0) {
                  const seekerIds = seekerRoles.map(r => r.user_id);
                  
                  // Add notifications for all seekers
                  notifications.push(
                    ...seekerIds.map(seekerId => ({
                      user_id: seekerId,
                      type: 'event_created',
                      title: 'New Event Available',
                      message: `A new event has been created: ${formData.title}`,
                      related_id: formData.title,
                      read: false,
                    }))
                  );
                }
              }
            } catch (seekerError) {
              console.warn('Warning: Could not fetch seekers:', seekerError);
              // Don't throw - still create swamiji notifications
            }
          }

          // Insert all notifications
          if (notifications.length > 0) {
            const { error: notifError } = await supabase
              .from('notifications')
              .insert(notifications);

            if (notifError) {
              console.warn('Warning: Could not create notifications:', notifError);
              // Don't throw - event was created successfully
            }
          }
        } catch (notifError) {
          console.warn('Warning: Notification creation failed:', notifError);
          // Don't throw - event was created successfully
        }
      }

      // Call LiveKit token generation for the event room
      if (roomId) {
        try {
          // Get user profile for name
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name')
            .eq('user_id', user.id)
            .single();

          // Get user role
          const { data: userRoles } = await supabase
            .from('user_roles')
            .select('role')
            .eq('user_id', user.id);
          
          const userDbRole = userRoles?.find(r => ['swamiji', 'facilitator', 'organization_admin', 'seeker'].includes(r.role))?.role || 'seeker';
          
          // Initialize LiveKit room for the event
          const { data: tokenData, error: tokenError } = await supabase.functions.invoke('livekit-token', {
            body: {
              sessionId: roomId,
              userRole: 'host',
              participantName: profile?.full_name || 'Event Host',
              metadata: JSON.stringify({
                role: userDbRole,
                displayRole: 'host'
              })
            }
          });

          if (tokenError) {
            console.warn('Warning: Could not initialize LiveKit room:', tokenError);
            // Don't throw - event was created successfully
          } else {
            console.log('LiveKit room initialized:', { roomId, token: tokenData?.token ? 'Generated' : 'Failed' });
          }
        } catch (liveKitError) {
          console.warn('Warning: LiveKit initialization failed:', liveKitError);
          // Don't throw - event was created successfully
        }
      }

      // Keep all event consumers in sync immediately after create/update.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['events'] }),
        queryClient.invalidateQueries({ queryKey: ['all-events-data'] }),
        queryClient.invalidateQueries({ queryKey: ['org-admin-upcoming-events'] }),
        queryClient.invalidateQueries({ queryKey: ['facilitator-upcoming-events'] }),
        queryClient.invalidateQueries({ queryKey: ['private-sessions'] }),
      ]);

      toast({
        title: "Success",
        description: `Event ${eventId ? 'updated' : 'created'} successfully. Times will be displayed in each viewer's local time zone.`,
      });

      clearCreateDraft();
      if (!eventId) {
        resetCreateForm();
      }
      console.log('[EventForm] Calling onSuccess with createdEventId:', createdEventId);
      onSuccess?.(createdEventId);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!eventId) return;

    // Ask for confirmation
    if (!window.confirm('Are you sure you want to delete this event? This action cannot be undone.')) {
      return;
    }

    setLoading(true);

    try {
      console.log('Attempting to delete event:', eventId);

      // Get event details before deletion for notifications
      const { data: event } = await supabase
        .from('events')
        .select('title')
        .eq('id', eventId)
        .single();

      const { error } = await supabase
        .from('events')
        .delete()
        .eq('id', eventId);

      if (error) {
        console.error('Delete error:', error);
        throw new Error(error.message || 'Failed to delete event');
      }

      console.log('Event deleted successfully');

      // Send cancellation notifications to registered seekers and cohosts
      if (event) {
        const { data: { user } } = await supabase.auth.getUser();
        await supabase.functions.invoke('notify-event-cancelled', {
          body: {
            eventId,
            eventTitle: event.title,
            cancelledBy: user?.id,
          },
        });
      }

      // Invalidate events queries to refresh the calendar
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      await queryClient.invalidateQueries({ queryKey: ['all-events-data'] });
      await queryClient.invalidateQueries({ queryKey: ['private-sessions'] });

      toast({
        title: "Success",
        description: "Event deleted successfully. Registered seekers and cohosts have been notified.",
      });

      onSuccess?.();
    } catch (error: any) {
      console.error('Delete exception:', error);
      toast({
        title: "Error",
        description: error.message || 'Failed to delete event',
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {showHeader && (
        <div className="sticky top-0 z-50 w-screen ml-[calc(-50vw+50%)] bg-orange-500 text-white py-4 px-6 mb-4">
          <h2 className="text-2xl font-bold">{eventId ? 'Edit Event' : 'Create New Event'}</h2>
        </div>
      )}
      <div className={showHeader ? 'space-y-4' : ''}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Event Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
              placeholder="Enter event title"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="event_type">Event Type</Label>
            <Select
              value={formData.event_type}
              onValueChange={(value) => setFormData({ ...formData, event_type: value })}
            >
          <SelectTrigger className="bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-background z-50">
            <SelectItem value="workshop">Workshop</SelectItem>
            <SelectItem value="satsang">Satsang</SelectItem>
            <SelectItem value="meditation">Meditation</SelectItem>
            <SelectItem value="ceremony">Ceremony</SelectItem>
            <SelectItem value="lecture">Lecture</SelectItem>
            <SelectItem value="retreat">Retreat</SelectItem>
            <SelectItem value="other">Other</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Show organization dropdown for facilitators */}
      {userProfile?.role === 'facilitator' && (
        <div className="space-y-2">
          <Label htmlFor="organization">Organization (Optional)</Label>
          <Select
            value={formData.organization_id || undefined}
            onValueChange={(value) => {
              console.log('[EventForm] Organization selected:', value);
              setFormData({ ...formData, organization_id: value });
            }}
          >
            <SelectTrigger className="bg-background">
              <SelectValue placeholder="Select organization (optional)" />
            </SelectTrigger>
            <SelectContent className="bg-background z-50">
              {organizations.map((org: any) => (
                <SelectItem key={org.id} value={org.id}>
                  {org.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Show multiple swamiji selection - required for all users */}
      <div className="space-y-2">
        <Label htmlFor="swamijis">
          Select Swamijis as Co-hosts *
        </Label>

        {/* MULTI SELECT DROPDOWN */}
        <Popover open={popoverOpen} onOpenChange={(open) => {
          console.log('[EventForm] Swamiji popover open changed:', open);
          setPopoverOpen(open);
        }}>
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={!formData.organization_id}
              className={cn(
                "w-full justify-between border rounded-md p-2 flex items-center bg-background text-foreground",
                formData.organization_id ? "hover:bg-muted" : "opacity-60 cursor-not-allowed"
              )}
            >
              {formData.organization_id
                ? (selectedSwamijis.length > 0 ? `${selectedSwamijis.length} selected` : "Select swamijis...")
                : "Select organization first"}
              <ChevronsUpDown className="h-4 w-4 opacity-50" />
            </button>
          </PopoverTrigger>

          <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" onOpenAutoFocus={(e) => e.preventDefault()}>
            {!formData.organization_id ? (
              <div className="p-3 text-sm text-muted-foreground">Please select an organization first to see available swamijis.</div>
            ) : (
              <Command>
                <CommandEmpty>No swamijis available.</CommandEmpty>
                <CommandGroup
                  className={cn(
                    "max-h-[300px] overflow-y-auto"
                  )}
                >
                  {/* SELECT ALL OPTION */}
                  <CommandItem
                    onSelect={() => {
                      if (selectedSwamijis.length === swamijis.length) {
                        setSelectedSwamijis([]);
                      } else {
                        setSelectedSwamijis(swamijis.map((s: any) => s.user_id));
                      }
                    }}
                    className="cursor-pointer font-semibold border-b"
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        selectedSwamijis.length === swamijis.length ? "opacity-100" : "opacity-0"
                      )}
                    />
                    Select All
                  </CommandItem>

                  {swamijis.map((swamiji: any) => {
                    const isSelected = selectedSwamijis.includes(swamiji.user_id);
                    return (
                      <CommandItem
                        key={swamiji.user_id}
                        onSelect={() => {
                          if (isSelected) {
                            setSelectedSwamijis(prev =>
                              prev.filter(id => id !== swamiji.user_id)
                            );
                          } else {
                            setSelectedSwamijis(prev => [...prev, swamiji.user_id]);
                          }
                        }}
                        className="cursor-pointer"
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            isSelected ? "opacity-100" : "opacity-0"
                          )}
                        />
                        {swamiji.full_name}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </Command>
            )}
          </PopoverContent>
        </Popover>

        {/* SELECTED TAGS */}
        {selectedSwamijis.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {selectedSwamijis.map((swamijiId) => {
              const swamiji = swamijis.find((s: any) => s.user_id === swamijiId);
              return (
                <div
                  key={swamijiId}
                  className="bg-orange-100 text-orange-800 px-3 py-1 rounded-full flex items-center gap-2 text-sm"
                >
                  {swamiji?.full_name}
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedSwamijis(selectedSwamijis.filter(id => id !== swamijiId))
                    }
                    className="hover:text-orange-900"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="start_datetime">Start Date & Time *</Label>
          <Input
            id="start_datetime"
            type="datetime-local"
            value={formData.start_datetime}
            onChange={(e) => setFormData({ ...formData, start_datetime: e.target.value })}
            min={getLocalDateTimeInput(new Date())}
            required
          />
          <p className="text-xs text-muted-foreground">
            Times are in your local time zone ({getUserTimeZoneDisplay()})
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="end_datetime">End Date & Time *</Label>
          <Input
            id="end_datetime"
            type="datetime-local"
            value={formData.end_datetime}
            onChange={(e) => setFormData({ ...formData, end_datetime: e.target.value })}
            required
          />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="max_attendees">Max Attendees (Optional)</Label>
          <Input
            id="max_attendees"
            type="number"
            value={formData.max_attendees}
            onChange={(e) => setFormData({ ...formData, max_attendees: e.target.value })}
            min="1"
          />
        </div>

        <div className="flex items-center space-x-2 pt-8">
          <Checkbox
            id="registration_required"
            checked={formData.registration_required}
            onCheckedChange={(checked) => setFormData({ ...formData, registration_required: checked as boolean })}
          />
          <Label htmlFor="registration_required">Registration Required</Label>
        </div>
      </div>

      <div className="flex justify-center gap-4">
        <Button type="submit" className="w-1/3" disabled={loading}>
          {loading ? 'Saving...' : eventId ? 'Update Event' : 'Create Event'}
        </Button>
        <Button 
          type="button" 
          variant="outline" 
          onClick={() => {
            clearCreateDraft();
            onSuccess?.();
          }} 
          disabled={loading}
          className="w-1/3"
        >
          Cancel
        </Button>
        {eventId && (
          <Button 
            type="button" 
            variant="destructive" 
            onClick={handleDeleteEvent} 
            disabled={loading}
            className="w-1/4"
          >
            Delete
          </Button>
        )}
      </div>
        </form>
      </div>
    </>
  );
}
