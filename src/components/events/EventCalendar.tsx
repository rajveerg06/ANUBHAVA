import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Calendar as CalendarIcon, MapPin, Users, Video, Clock, Plus, CheckCircle, Edit2, Save, X, Check, AlertCircle } from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth, startOfWeek, endOfWeek } from 'date-fns';
import { formatLocalTime, getLocalDateTimeInput, convertLocalToUTC, getUserTimeZoneDisplay } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { EventForm } from './EventForm';
import { EventDetailsDescription } from './EventDetailsDescription';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/components/auth/AuthContext';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { canJoinEvent as canJoinEventUtil, isEventOngoing as isEventOngoingUtil, isEventCompleted as isEventCompletedUtil } from '@/utils/eventUtils';

interface EventCalendarProps {
  headerActions?: React.ReactNode;
}

// Helper to format UTC date in user's local time zone for display
const formatLocalTimeDisplay = (utcDate: Date | string) => {
  return formatLocalTime(utcDate);
};

// Helper to format time with time zone for calendar grid
const formatTimeWithZone = (utcDate: Date | string) => {
  const time = formatLocalTime(utcDate, { hour: '2-digit', minute: '2-digit', hour12: false });
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return `${time} ${zone.split('/')[1] || zone}`; // Show abbreviated zone like "IST" or "EST"
};

// Helper to get datetime-local input value in user's time zone
const getLocalDateTimeInputValue = (utcDate: Date | string) => {
  return getLocalDateTimeInput(utcDate);
};

// Helper to get user's time zone display name
const getUserTimeZoneDisplayName = () => {
  return getUserTimeZoneDisplay();
};

// Unified event type for the calendar (covers both group events and private sessions)
interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  start_datetime: string;
  end_datetime: string;
  created_by?: string;
  event_type: string;
  status?: string;
  livekit_room_id?: string | null;
  is_private?: boolean;
  is_virtual?: boolean;
  location?: string;
  registration_required?: boolean;
  max_attendees?: number;
  organization_id?: string;
  duration_minutes?: number;
  seeker_id?: string;
  swami_id?: string;
  registered_by_current_user?: boolean;
  registrations?: Array<{ count: number }>;
  organization?: { name: string };
  seeker?: { full_name: string; user_id: string };
  swami?: { full_name: string; user_id: string };
}

export function EventCalendar({ headerActions }: EventCalendarProps = {}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [isEditingTime, setIsEditingTime] = useState(false);
  const [editedDateTime, setEditedDateTime] = useState('');
  const [editedDuration, setEditedDuration] = useState('60');

  // Helper to get join button text based on event status and time
  const getJoinButtonText = (event: any) => {
    if (!event.start_datetime) {
      return 'No time set';
    }
    
    const eventEnd = new Date(event.end_datetime);
    const currentTime = new Date();
    
    // Check if event has already ended
    if (currentTime > eventEnd) {
      return 'Event Completed';
    }
    
    if (!canJoinEventUtil(event)) {
      const eventStart = new Date(event.start_datetime);
      const timeUntilStart = eventStart.getTime() - currentTime.getTime();
      const minutesUntilStart = Math.ceil(timeUntilStart / (1000 * 60));
      
      if (minutesUntilStart <= 60) {
        return `Starts in ${minutesUntilStart} minute${minutesUntilStart !== 1 ? 's' : ''}`;
      } else {
        const hoursUntilStart = Math.ceil(minutesUntilStart / 60);
        return `Starts in ${hoursUntilStart} hour${hoursUntilStart !== 1 ? 's' : ''}`;
      }
    }
    
    return 'Join Session';
  };

  // Get today's date range and ongoing events
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0);
  const todayEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);
    // Hide private sessions from Swamijis on the calendar view.
    // Swamijis should focus on group events; private sessions are shown in their dedicated dashboard/page.

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  // Check current user's role
  const { data: userRole } = useQuery({
    queryKey: ['user-role', user?.id],
    queryFn: async () => {
      if (!user?.id) {
        console.log('EventCalendar: no user available for role lookup');
        return null;
      }

      try {
        console.log('EventCalendar: fetching user role for', user.id);
        const { data, error } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id)
          .maybeSingle();

        if (error) {
          console.error('EventCalendar: error fetching user role', error);
          throw error;
        }

        console.log('EventCalendar: userRole ->', data?.role);
        return data?.role || null;
      } catch (err) {
        console.error('EventCalendar: exception while fetching user role', err);
        return null;
      }
    },
    enabled: !!user?.id,
  });

  // Get user's organization information
  const { data: userOrganization } = useQuery({
    queryKey: ['user-organization', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;

      // Get organization from user's profile
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('organization_id, full_name, organizations(name)')
        .eq('user_id', user.id)
        .maybeSingle();

      if (profileError) {
        console.error('EventCalendar: error fetching profile/organization', profileError);
        return null;
      }

      console.log('EventCalendar: userOrganization ->', {
        organization_id: profile?.organization_id,
        full_name: profile?.full_name,
      });

      if (profile?.organization_id) {
        return {
          organization_id: profile.organization_id,
          full_name: profile.full_name,
          organizations: profile.organizations
        };
      }

      return null;
    },
    enabled: !!user?.id,
  });

  const { data: events = [] } = useQuery({
    queryKey: ['events', format(monthStart, 'yyyy-MM'), userRole, user?.id, userOrganization?.organization_id],
    queryFn: async () => {
      console.log('EventCalendar: events query start', { userId: user?.id, userRole, orgId: userOrganization?.organization_id });

      let query = supabase
        .from('events')
        .select(`
          *,
          organization:organizations(name),
          registrations:event_registrations(count)
        `)
        .gte('start_datetime', monthStart.toISOString())
        .lte('start_datetime', monthEnd.toISOString());

      // Apply role-based organization filtering:
      // - Organization admins: only events for their organization
      // - Seekers & Facilitators: see events from ALL organizations (no org filter)
      // - Swamijis: do not apply org filter here; they will be post-filtered to events
      //   where they are listed as cohosts.
      if (userRole === 'organization_admin' && userOrganization?.organization_id) {
        // Include events that belong to the admin's organization OR events they personally created.
        // This covers cases where an event was created but organization_id may be missing or mismatched.
        try {
          query = query.or(`organization_id.eq.${userOrganization.organization_id},created_by.eq.${user?.id}`);
        } catch (e) {
          // Fallback to simple equality if `.or` fails for any reason
          query = query.eq('organization_id', userOrganization.organization_id);
        }
      }

      const { data, error } = await query.order('start_datetime');

      if (error) {
        console.error('EventCalendar: error fetching events', error);
        throw error;
      }
      
      let filteredEvents = data || [];

      // Try to fetch creator profile names separately since the implicit foreign-key
      // relationship name used previously (`profiles!events_created_by_fkey`) may not
      // exist in the PostgREST schema cache (causes PGRST200). Fetch profiles for
      // the `created_by` user ids and attach `created_by_user` records to each event.
      try {
        const createdByIds = Array.from(new Set(filteredEvents.map((e: any) => e.created_by).filter(Boolean)));
        if (createdByIds.length > 0) {
          const { data: creators, error: creatorsError } = await supabase
            .from('profiles')
            .select('user_id, full_name')
            .in('user_id', createdByIds);

          if (!creatorsError && creators) {
            const creatorsMap = new Map(creators.map((c: any) => [c.user_id, c]));
            filteredEvents = filteredEvents.map((ev: any) => ({
              ...ev,
              created_by_user: creatorsMap.get(ev.created_by) || null,
            }));
          }
        }
      } catch (attachErr) {
        console.warn('EventCalendar: failed to attach created_by_user profiles', attachErr);
      }
      console.log('EventCalendar: fetched events count', filteredEvents.length);
      
      // Fetch registration rows for the events returned and attach both a
      // `registered_by_current_user` flag and a registration `count` to each
      // event. Add detailed console logs to help diagnose fetch failures.
      try {
        const eventIds = filteredEvents.map((e: any) => e.id).filter(Boolean);
        if (eventIds.length === 0) {
          console.log('EventCalendar: no events to fetch registrations for');
          filteredEvents = filteredEvents.map((ev: any) => ({ ...ev, registered_by_current_user: false }));
        } else {
          console.log('EventCalendar: fetching registrations for events', { count: eventIds.length });
          const { data: regsAll, error: regsAllError } = await supabase
            .from('event_registrations')
            .select('event_id, user_id')
            .in('event_id', eventIds);

          if (regsAllError) {
            console.error('EventCalendar: error fetching event_registrations', regsAllError);
          }

          console.log('EventCalendar: registrations fetched', { total: regsAll?.length || 0, sample: regsAll?.slice?.(0, 5) });

          // Build maps for counts and whether current user is registered
          const countsMap = new Map<string, number>();
          const userRegSet = new Set<string>();

          if (Array.isArray(regsAll)) {
            regsAll.forEach((r: any) => {
              const evId = r.event_id;
              countsMap.set(evId, (countsMap.get(evId) || 0) + 1);
              if (user && r.user_id === user.id) {
                userRegSet.add(evId);
              }
            });
          }

          // Attach flags and counts to events and log mismatches for debugging
          filteredEvents = filteredEvents.map((ev: any) => {
            const count = countsMap.get(ev.id) || ev.registrations?.[0]?.count || 0;
            const registered = userRegSet.has(ev.id) || false;
            const out = { ...ev, registered_by_current_user: registered, registrations: [{ count }] };
            if (registered) {
              console.log('EventCalendar: user is registered for event', { eventId: ev.id, userId: user?.id });
            }
            return out;
          });
        }
      } catch (regErr) {
        console.warn('EventCalendar: failed to fetch/attach registration rows', regErr);
        filteredEvents = filteredEvents.map((ev: any) => ({ ...ev, registered_by_current_user: false }));
      }

      // Filter events for Swamijis - they should only see events where they are cohosts or created the event
      if (userRole === 'swamiji' && user?.id) {
        const userFullName = userOrganization?.full_name?.toLowerCase().trim();
        console.log('EventCalendar: Filtering events for Swamiji', { userId: user.id, userFullName, totalEvents: filteredEvents.length });

        filteredEvents = filteredEvents.filter(event => {
          // Parse cohost information from description
          const cohostsMatch = event.description?.match(/\[VIDEO_SESSION_COHOSTS:\s*([^\]]+)\]/);
          if (cohostsMatch) {
            const cohosts = cohostsMatch[1].split(',').map((c: string) => c.trim());
            const normalized = cohosts.map((c: string) => c.toLowerCase());
            // Match by user id OR by full_name (support events where creator used names instead of ids)
            const idMatch = normalized.includes(user.id.toLowerCase());
            const nameMatch = userFullName && normalized.includes(userFullName);
            console.log('EventCalendar: Event cohost check', {
              eventId: event.id,
              eventTitle: event.title,
              cohosts,
              normalized,
              userId: user.id.toLowerCase(),
              userFullName,
              idMatch,
              nameMatch
            });
            if (idMatch || nameMatch) return true;
            return false;
          }
          // For events without explicit cohost information, only show events the Swamiji created
          const isCreator = event.created_by === user.id;
          console.log('EventCalendar: Event creator check', {
            eventId: event.id,
            eventTitle: event.title,
            isCreator,
            created_by: event.created_by,
            userId: user.id
          });
          return isCreator;
        });
        console.log('EventCalendar: events after swamiji cohost filter', filteredEvents.length);
      }
      
      return filteredEvents;
    }
  });

  // Fetch private sessions
  const { data: privateSessions = [] } = useQuery({
    queryKey: ['private-sessions', format(monthStart, 'yyyy-MM'), user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      try {
        // Fetch all sessions visible to current user (via RLS policies)
        // Don't use implicit joins - just get the raw data
        const { data, error } = await supabase
          .from('private_sessions')
          .select('*')
          .order('scheduled_at');

        if (error) {
          console.error('Error fetching private sessions:', error);
          return [];
        }
        
        if (!data || data.length === 0) {
          console.log('No private sessions found');
          return [];
        }

        console.log(`Found ${data.length} private sessions, filtering by today...`);
        
        // Now fetch profile data separately
        const seekerIds = [...new Set(data.map(s => s.seeker_id).filter(Boolean))];
        const swamiIds = [...new Set(data.map(s => s.swami_id).filter(Boolean))];
        const allUserIds = [...new Set([...seekerIds, ...swamiIds])];

        let profileMap = new Map();
        if (allUserIds.length > 0) {
          const { data: profiles, error: profileError } = await supabase
            .from('profiles')
            .select('user_id, full_name')
            .in('user_id', allUserIds);

          if (!profileError && profiles) {
            profileMap = new Map(profiles.map(p => [p.user_id, p]));
          }
        }

        // Add profile data to sessions
        const sessionsWithProfiles = data.map(session => ({
          ...session,
          seeker: profileMap.get(session.seeker_id),
          swami: profileMap.get(session.swami_id),
        }));
        
        // Filter to only include sessions within the current month view
        // For pending/accepted sessions, use preferred_datetime; for scheduled, use scheduled_at
        const filtered = sessionsWithProfiles.filter(session => {
          const dateToCheck = new Date(session.scheduled_at || session.preferred_datetime || '');
          const isInRange = dateToCheck >= monthStart && dateToCheck <= monthEnd;
          if (!isInRange) {
            console.log(`Filtering out ${session.title} (date: ${session.scheduled_at || session.preferred_datetime})`);
          }
          return isInRange;
        });
        
        console.log(`After month filter: ${filtered.length} sessions`);
        return filtered;
      } catch (err) {
        console.error('Exception fetching private sessions:', err);
        return [];
      }
    },
    enabled: !!user?.id,
  });

  // Merge events and private sessions into unified calendar items
  const allSessions = React.useMemo(() => {
    const formattedPrivateSessions = privateSessions.map(session => {
      // Use scheduled_at if available (confirmed time), otherwise preferred_datetime (requested time)
      const sessionDate = session.scheduled_at || session.preferred_datetime;
      return {
        id: session.id,
        title: session.title,
        start_datetime: sessionDate,
        end_datetime: sessionDate ? new Date(new Date(sessionDate).getTime() + (session.duration_minutes || 60) * 60000).toISOString() : null,
        description: session.description,
        event_type: 'private_session',
        is_private: true,
        session_type: 'private',
        status: session.status,
        seeker: session.seeker,
        swami: session.swami,
        duration_minutes: session.duration_minutes || 60,
        livekit_room_id: session.livekit_room_id,
      };
    });

    return [...events, ...formattedPrivateSessions].sort((a, b) => 
      new Date(a.start_datetime || '').getTime() - new Date(b.start_datetime || '').getTime()
    );
  }, [events, privateSessions]);

  // Keep the selectedEvent in sync with latest fetched session objects.
  // This ensures properties attached to events (like `registered_by_current_user`)
  // are reflected in the details dialog even if the user registered from a
  // different UI surface (popover/list) and `selectedEvent` still references
  // an older object instance.
  React.useEffect(() => {
    if (!selectedEvent?.id) return;
    const updated = allSessions.find((s: any) => s.id === selectedEvent.id);
    if (updated && updated !== selectedEvent) {
      console.log('EventCalendar: syncing selectedEvent with latest cache', { eventId: selectedEvent.id });
      setSelectedEvent(updated);
    }
  }, [allSessions, selectedEvent?.id]);

  // Helper to open an event and log its id for debugging when user clicks it
  const openEvent = (ev: any) => {
    try {
      console.log('EventCalendar: opening event details', { eventId: ev?.id, userId: user?.id });
    } catch (err) {
      console.warn('EventCalendar: failed to log opening event', err);
    }
    setSelectedEvent(ev);
  };

  // Check if current user is registered for the selected event
  const { data: userRegistration } = useQuery({
    queryKey: ['event-registration', selectedEvent?.id, user?.id],
    queryFn: async () => {
      if (!selectedEvent?.id || !user?.id) return null;

      const { data, error } = await supabase
        .from('event_registrations')
        .select('*')
        .eq('event_id', selectedEvent.id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!selectedEvent?.id && !!user?.id,
  });

  // Helper to determine if the currently-selected event is registered by the
  // logged-in user. Prefer the attached `registered_by_current_user` flag,
  // then fall back to the per-event `userRegistration` query and the
  // month-scoped `userRegistrations` list.
  const isSelectedEventRegistered = (ev?: any) => {
    const e = ev || selectedEvent;
    if (!e) return false;
    if (e.registered_by_current_user) return true;
    if (userRegistration) return true;
    return userRegistrations.some((r: any) => r.event_id === e.id);
  };

  // Get user registrations for all events in current month view
  const { data: userRegistrations = [] } = useQuery({
    queryKey: ['user-registrations', format(monthStart, 'yyyy-MM'), user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      // First get all event IDs for the current month
      const { data: monthEvents, error: eventsError } = await supabase
        .from('events')
        .select('id')
        .gte('start_datetime', monthStart.toISOString())
        .lte('start_datetime', monthEnd.toISOString());

      if (eventsError) throw eventsError;
      
      const eventIds = monthEvents?.map(e => e.id) || [];
      
      if (eventIds.length === 0) return [];

      // Then get registrations for those events
      const { data, error } = await supabase
        .from('event_registrations')
        .select('event_id')
        .eq('user_id', user.id)
        .in('event_id', eventIds);

      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  // Real-time subscription to private_sessions changes
  React.useEffect(() => {
    const channel = supabase
      .channel('private-sessions-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'private_sessions'
        },
        (payload) => {
          console.log('Private session change detected:', payload);
          // Invalidate the private sessions query to trigger a refetch
          queryClient.invalidateQueries({ queryKey: ['private-sessions'] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  // Register for event mutation (returns created row and patches cache immediately)
  const registerMutation = useMutation({
    mutationFn: async (eventId: string) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('event_registrations')
        .insert({
          event_id: eventId,
          user_id: user.id,
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    onSuccess: (createdRegistration, eventId) => {
      console.log('EventCalendar: registerMutation.onSuccess', { createdRegistration, eventId, userId: user?.id });
      // Update per-event registration cache so details dialog reflects
      // that the current user is registered immediately.
      queryClient.setQueryData(['event-registration', eventId, user?.id], createdRegistration);

      // Add to month-scoped user registrations list
      queryClient.setQueryData(['user-registrations', format(monthStart, 'yyyy-MM'), user?.id], (old: any) => {
        const existing: any[] = Array.isArray(old) ? old : [];
        if (existing.some(r => r.event_id === eventId)) return existing;
        return [...existing, { event_id: eventId }];
      });

      // Try to increment local events cache registration count if present
      const eventsKey = ['events', format(monthStart, 'yyyy-MM'), userRole, user?.id, userOrganization?.organization_id];
      queryClient.setQueryData(eventsKey, (old: any) => {
        if (!Array.isArray(old)) return old;
        return old.map((ev: any) => {
          if (ev.id !== eventId) return ev;
          const current = ev.registrations?.[0]?.count || 0;
          return { ...ev, registrations: [{ count: current + 1 }] };
        });
      });

      // Keep a fallback invalidation to be safe
      queryClient.invalidateQueries({ queryKey: ['events'] });

      // If the event details dialog is open for this event, update it immediately
      if (selectedEvent?.id === eventId) {
        setSelectedEvent((prev: any) => {
          if (!prev) return prev;
          const current = prev.registrations?.[0]?.count || 0;
          console.log('EventCalendar: marking selectedEvent registered locally', { eventId, userId: user?.id });
          return { ...prev, registered_by_current_user: true, registrations: [{ count: current + 1 }] };
        });
      }

      toast({
        title: 'Registration Successful',
        description: 'You have been registered for this event',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Registration Failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Unregister from event mutation (returns deleted row and patches cache immediately)
  const unregisterMutation = useMutation({
    mutationFn: async (eventId: string) => {
      if (!user?.id) throw new Error('Not authenticated');

      try {
        // Perform delete without asking the server to return the deleted
        // representation. Some PostgREST/RLS configurations will return 406
        // Not Acceptable when a DELETE attempts to return rows the current
        // role is not allowed to SELECT. Avoid requesting a representation
        // and just treat success as a truthy result.
        const { error } = await supabase
          .from('event_registrations')
          .delete()
          .eq('event_id', eventId)
          .eq('user_id', user.id);

        if (error) throw error;
        return true;
      } catch (err: any) {
        console.error('EventCalendar: unregisterMutation error', err);
        throw err;
      }
    },
    onSuccess: (_deletedRow, eventId) => {
      console.log('EventCalendar: unregisterMutation.onSuccess', { deletedRow: _deletedRow, eventId, userId: user?.id });
      // Clear per-event registration cache
      queryClient.setQueryData(['event-registration', eventId, user?.id], null);

      // Remove from month-scoped user registrations
      queryClient.setQueryData(['user-registrations', format(monthStart, 'yyyy-MM'), user?.id], (old: any) => {
        if (!Array.isArray(old)) return [];
        return old.filter((r: any) => r.event_id !== eventId);
      });

      // Decrement local events cache registration count if present
      const eventsKey = ['events', format(monthStart, 'yyyy-MM'), userRole, user?.id, userOrganization?.organization_id];
      queryClient.setQueryData(eventsKey, (old: any) => {
        if (!Array.isArray(old)) return old;
        return old.map((ev: any) => {
          if (ev.id !== eventId) return ev;
          const current = ev.registrations?.[0]?.count || 0;
          return { ...ev, registrations: [{ count: Math.max(0, current - 1) }] };
        });
      });

      // Do invalidation to refresh events
      queryClient.invalidateQueries({ queryKey: ['events'] });
      toast({
        title: 'Unregistered Successfully',
        description: 'You have been unregistered from this event',
      });

      // If the event details dialog is open for this event, update it immediately
      if (selectedEvent?.id === eventId) {
        setSelectedEvent((prev: any) => {
          if (!prev) return prev;
          const current = prev.registrations?.[0]?.count || 0;
          console.log('EventCalendar: marking selectedEvent unregistered locally', { eventId, userId: user?.id });
          return { ...prev, registered_by_current_user: false, registrations: [{ count: Math.max(0, current - 1) }] };
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: 'Unregistration Failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Cancel event mutation (for organization admins)
  const cancelEventMutation = useMutation({
    mutationFn: async (eventId: string) => {
      if (!user?.id) throw new Error('Not authenticated');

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

      if (error) throw error;

      // Send cancellation notifications to registered seekers and cohosts
      if (event) {
        await supabase.functions.invoke('notify-event-cancelled', {
          body: {
            eventId,
            eventTitle: event.title,
            cancelledBy: user.id,
          },
        });
      }
    },
    onSuccess: () => {
      // Invalidate queries to refresh views
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['private-sessions'] });
      setSelectedEvent(null);
      toast({
        title: "Success",
        description: "Event deleted successfully. Registered seekers and cohosts have been notified.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Delete Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateSessionTimeMutation = useMutation({
    mutationFn: async ({ sessionId, scheduledAt, durationMinutes }: { sessionId: string; scheduledAt: string; durationMinutes: number }) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('private_sessions')
        .update({
          scheduled_at: scheduledAt,
          duration_minutes: durationMinutes,
          status: 'scheduled',
        })
        .eq('id', sessionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['private-sessions'] });
      toast({
        title: "Session Time Updated",
        description: "Session timing has been saved",
      });
      setIsEditingTime(false);
      setSelectedEvent(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const approveSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('private_sessions')
        .update({ status: 'accepted' })
        .eq('id', sessionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['private-sessions'] });
      toast({
        title: "Session Approved",
        description: "The session request has been approved",
      });
      setSelectedEvent(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const rejectSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('private_sessions')
        .update({ status: 'rejected' })
        .eq('id', sessionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['private-sessions'] });
      toast({
        title: "Session Rejected",
        description: "The session request has been rejected",
      });
      setSelectedEvent(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleEditTime = (event: any) => {
    if (event.start_datetime) {
      setEditedDateTime(getLocalDateTimeInput(event.start_datetime));
    }
    setEditedDuration(event.duration_minutes?.toString() || '60');
    setIsEditingTime(true);
  };

  const handleSaveTime = () => {
    if (!editedDateTime || !selectedEvent?.id) return;

    // Convert IST input to UTC
    const utcDate = convertLocalToUTC(editedDateTime);

    updateSessionTimeMutation.mutate({
      sessionId: selectedEvent.id,
      scheduledAt: utcDate.toISOString(),
      durationMinutes: parseInt(editedDuration) || 60,
    });
  };

  // Get events for a specific day in calendar
  const getEventsForDay = (day: Date) => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    
    return allSessions.filter((event: any) => {
      if (!event.start_datetime) return false;
      
      // Convert UTC event time to user's local timezone for comparison
      const utcDate = new Date(event.start_datetime);
      
      // Create a date string in user's timezone
      const localDateString = new Intl.DateTimeFormat('en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone,
      }).format(utcDate);
      
      // Parse the local date string
      const [year, month, dayOfMonth] = localDateString.split('-').map(Number);
      const localDate = new Date(year, month - 1, dayOfMonth);
      
      // Compare with the calendar day
      return isSameDay(localDate, day);
    });
  };

  // Get event type color based on event type and status
  const getEventTypeColor = (type: string, status?: string) => {
    // For private sessions, use status-based colors
    if (type === 'private_session') {
      if (status === 'accepted' || status === 'scheduled' || status === 'active') {
        return 'bg-primary';
      } else if (status === 'rejected' || status === 'cancelled') {
        return 'bg-destructive';
      } else {
        return 'bg-amber-500'; // pending
      }
    }
    
    // For group events, use type-based colors
    const colors: Record<string, string> = {
      workshop: 'bg-blue-500',
      satsang: 'bg-purple-500',
      meditation: 'bg-primary',
      ceremony: 'bg-orange-500',
      lecture: 'bg-pink-500',
      retreat: 'bg-indigo-500',
      other: 'bg-gray-500',
    };
    return colors[type] || colors.other;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1))}
          >
            Previous
          </Button>
          <h2 className="text-2xl font-bold">
            {format(currentDate, 'MMMM yyyy')}
          </h2>
          <Button
            variant="outline"
            onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1))}
          >
            Next
          </Button>
        </div>

        <div className="flex items-center gap-2">
          {headerActions}
        </div>
      </div>

      {/* Calendar Grid */}
      <Card>
        <CardContent className="p-6">
          <div className="grid grid-cols-7 gap-2">
            {/* Day headers */}
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="text-center font-semibold text-sm p-2">
                {day}
              </div>
            ))}

            {/* Calendar days */}
            {calendarDays.map((day, index) => {
              const dayEvents = getEventsForDay(day);
              const isCurrentMonth = isSameMonth(day, currentDate);
              const isToday = isSameDay(day, new Date());

              return (
                <div
                  key={index}
                  className={`min-h-[100px] border rounded-lg p-2 ${
                    !isCurrentMonth ? 'bg-muted/30' : ''
                  } ${isToday ? 'border-primary border-2' : ''}`}
                >
                  <div className={`text-sm font-medium mb-1 ${!isCurrentMonth ? 'text-muted-foreground' : ''}`}>
                    {format(day, 'd')}
                  </div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 2).map((event: any) => {
                      const now = new Date();
                      const eventStart = event.start_datetime ? new Date(event.start_datetime) : null;
                      const eventEnd = event.end_datetime ? new Date(event.end_datetime) : null;
                      const isCompleted = eventEnd ? now > eventEnd : false;
                      const isOngoing = eventStart && eventEnd ? now >= eventStart && now <= eventEnd : false;
                      const isUserRegisteredForEvent = event.registered_by_current_user || userRegistrations.some(reg => reg.event_id === event.id);

                      return (
                        <button
                          key={event.id}
                          onClick={() => openEvent(event)}
                          title={event.title}
                          className={`w-full text-left text-xs p-1 rounded ${getEventTypeColor(event.event_type, event.status)} text-white truncate hover:opacity-80 ${
                            isCompleted ? 'opacity-50' : ''
                          }`}
                        >
                          {event.title}
                          {isOngoing && !isUserRegisteredForEvent && event.registration_required && event.event_type !== 'private_session' && userRole !== 'swamiji' && userRole !== 'organization_admin' && userRole !== 'facilitator' && (
                            <span className="ml-2 inline-block align-middle">
                              <Badge className="bg-destructive text-white">Unregistered</Badge>
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {dayEvents.length > 2 && (
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button size="sm" variant="ghost" className="text-xs text-muted-foreground p-1">
                            {dayEvents.length} events
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-72 p-2">
                          <div className="space-y-2">
                            {dayEvents.map((ev: any) => {
                              const isUserRegistered = ev.registered_by_current_user || userRegistrations.some(reg => reg.event_id === ev.id);
                              const currentRegistrations = ev.registrations?.[0]?.count || 0;
                              const isAtCapacity = ev.max_attendees && currentRegistrations >= ev.max_attendees;
                              const now = new Date();
                              const eventStart = new Date(ev.start_datetime);
                              const eventEnd = new Date(ev.end_datetime);
                              const isOngoing = now >= eventStart && now <= eventEnd;
                              const isCompleted = now > eventEnd;
                              const isHost = ev.created_by === user?.id || 
                                (userRole === 'organization_admin' && 
                                 userOrganization?.organization_id === ev.organization_id);

                              return (
                                <div 
                                  key={ev.id} 
                                  className={`flex items-center justify-between gap-2 p-2 rounded cursor-pointer hover:opacity-90 transition-opacity ${
                                    isCompleted 
                                      ? `${getEventTypeColor(ev.event_type, ev.status)} text-white opacity-50` 
                                      : `${getEventTypeColor(ev.event_type, ev.status)} text-white`
                                  }`}
                                  onClick={() => openEvent(ev)}
                                >
                                  <div className="flex-1 text-xs truncate">
                                    <div className="font-medium">{ev.title} {isOngoing && !isUserRegistered && ev.registration_required && ev.event_type !== 'private_session' && userRole !== 'swamiji' && userRole !== 'organization_admin' && userRole !== 'facilitator' && (
                                      <span className="ml-2 inline-block align-middle">
                                        <Badge className="bg-destructive text-white">Unregistered</Badge>
                                      </span>
                                    )}</div>
                                    <div className={`text-[11px] ${isCompleted ? 'text-white/70' : 'text-white/80'}`}>
                                      {ev.start_datetime ? formatLocalTime(ev.start_datetime, { hour: '2-digit', minute: '2-digit', hour12: false }) : 'No time'} • {ev.event_type === 'private_session' ? 'Private' : 'Group'}
                                      {isCompleted && ' • Completed'}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    
                                    {/* Group Events Only */}
                                    {ev.event_type !== 'private_session' && !isCompleted && (
                                      <>
                        {isHost && ev.livekit_room_id ? (
                          <Button 
                            size="sm" 
                            disabled={!canJoinEventUtil(ev)}
                            onClick={(e) => { e.stopPropagation(); navigate(`/session/${ev.livekit_room_id}`); }}
                          >
                            {getJoinButtonText(ev).replace('Join', 'Start')}
                          </Button>
                        ) : userRole === 'swamiji' && !isHost && ev.livekit_room_id ? (
                          <Button 
                            size="sm" 
                            disabled={!canJoinEventUtil(ev)}
                            onClick={(e) => { e.stopPropagation(); navigate(`/session/${ev.livekit_room_id}`); }}
                          >
                            Join
                          </Button>
                        ) : userRole !== 'swamiji' && !isHost && isUserRegistered && ev.livekit_room_id ? (
                          <Button 
                            size="sm" 
                            disabled={!canJoinEventUtil(ev)}
                            onClick={(e) => { e.stopPropagation(); navigate(`/session/${ev.livekit_room_id}`); }}
                          >
                            Join
                          </Button>
                                        ) : userRole !== 'swamiji' && !isHost && !isUserRegistered && ev.registration_required && !isOngoing && !isAtCapacity ? (
                                          <Button 
                                            size="sm" 
                                            variant="outline" 
                                            disabled={registerMutation.isPending}
                                            onClick={(e) => { e.stopPropagation(); registerMutation.mutate(ev.id); }}
                                          >
                                            Register
                                          </Button>
                                        ) : null}
                                      </>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </PopoverContent>
                      </Popover>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Event Details Dialog */}
      <Dialog open={!!selectedEvent} onOpenChange={() => setSelectedEvent(null)}>
        <DialogContent className="p-0">
          <DialogHeader className="bg-primary text-primary-foreground rounded-t-lg">
            <DialogTitle className="text-lg font-bold py-4 px-6">{selectedEvent?.title}</DialogTitle>
          </DialogHeader>
          {selectedEvent && (
            <div className="space-y-4 p-6">
              <div className="flex items-center gap-2">
                    <Badge>{selectedEvent.event_type}</Badge>
                    <Badge variant="outline">{selectedEvent.status}</Badge>
                {(() => {
                  const now = new Date();
                  const eventEnd = new Date(selectedEvent.end_datetime);
                  const isCompleted = now > eventEnd;
                  return isCompleted ? (
                    <Badge variant="secondary">
                      ✓ Completed
                    </Badge>
                  ) : null;
                })()}
                    {/* Show Registered/Unregistered badge for ongoing group events */}
                    {(() => {
                      if (selectedEvent.event_type === 'private_session') return null;
                      const now = new Date();
                      const start = selectedEvent.start_datetime ? new Date(selectedEvent.start_datetime) : null;
                      const end = selectedEvent.end_datetime ? new Date(selectedEvent.end_datetime) : null;
                      const isOngoing = start && end ? now >= start && now <= end : false;
                      const isRegistered = isSelectedEventRegistered(selectedEvent);
                      if (isOngoing && isRegistered) {
                        return (
                          <Badge variant="outline" className="text-primary">
                            Registered
                          </Badge>
                        );
                      }
                      if (isOngoing && !isRegistered && selectedEvent.registration_required && userRole !== 'swamiji' && userRole !== 'organization_admin' && userRole !== 'facilitator') {
                        
                        return (
                          <Badge
                            variant="destructive"
                            className="bg-red-600 text-white"
                          >
                            Unregistered 
                          </Badge>
                        );
                      }
                      return null;
                    })()}
              </div>

              {/* Enhanced event details rendering */}
              <EventDetailsDescription description={selectedEvent.description} selectedEvent={selectedEvent} />

              <div className="space-y-2 text-sm">
                {/* Registration count for group events */}
                {selectedEvent.event_type !== 'private_session' && selectedEvent.registrations && (
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    <span>{selectedEvent.registrations[0]?.count || 0} registered</span>
                    {selectedEvent.max_attendees && (
                      <span className="text-muted-foreground">/ {selectedEvent.max_attendees} max</span>
                    )}
                  </div>
                )}

                {/* Time Display/Edit for Private Sessions */}
                {selectedEvent.event_type === 'private_session' && (
                  <>
                    {!isEditingTime ? (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4" />
                          <span>
                            {selectedEvent.start_datetime ? `${formatLocalTime(selectedEvent.start_datetime, {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: true
                            })} (${getUserTimeZoneDisplay()})` : 'No time set'}
                            {selectedEvent.end_datetime && ` - ${formatLocalTime(selectedEvent.end_datetime, {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: true
                            })}`}
                          </span>
                        </div>
                        {(selectedEvent.status === 'pending' || selectedEvent.status === 'accepted') && (
                          <Button 
                            size="sm" 
                            variant="ghost"
                            onClick={() => handleEditTime(selectedEvent)}
                          >
                            <Edit2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2 border p-3 rounded-lg bg-muted/30">
                        <div>
                          <Label className="text-xs">Date & Time (IST)</Label>
                          <Input
                            type="datetime-local"
                            value={editedDateTime}
                            onChange={(e) => setEditedDateTime(e.target.value)}
                            className="mt-1"
                          />
                        </div>
                        <div>
                          <Label className="text-xs">Duration (minutes)</Label>
                          <Input
                            type="number"
                            min="15"
                            max="480"
                            value={editedDuration}
                            onChange={(e) => setEditedDuration(e.target.value)}
                            className="mt-1"
                          />
                        </div>
                        <div className="flex gap-2 justify-end">
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => setIsEditingTime(false)}
                          >
                            <X className="h-3 w-3 mr-1" />
                            Cancel
                          </Button>
                          <Button 
                            size="sm"
                            onClick={handleSaveTime}
                            disabled={updateSessionTimeMutation.isPending || !editedDateTime}
                          >
                            <Save className="h-3 w-3 mr-1" />
                            {updateSessionTimeMutation.isPending ? 'Saving...' : 'Save'}
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Regular time display for events */}
                {selectedEvent.event_type !== 'private_session' && (
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    <span>
                      {selectedEvent.start_datetime ? formatLocalTime(selectedEvent.start_datetime, { 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric', 
                        hour: 'numeric', 
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: true 
                      }) : 'No time set'} 
                      {selectedEvent.end_datetime && ` - ${formatLocalTime(selectedEvent.end_datetime, { 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric', 
                        hour: 'numeric', 
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: true 
                      })}`}
                    </span>
                  </div>
                )}

                {selectedEvent.is_virtual ? (
                  <div className="flex items-center gap-2">
                    <Video className="h-4 w-4" />
                    <span>Virtual Event</span>
                  </div>
                ) : selectedEvent.location && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    <span>{selectedEvent.location}</span>
                  </div>
                )}
              </div>

              {/* Approve/Reject buttons for Swamiji with pending sessions */}
              {selectedEvent.event_type === 'private_session' && 
                selectedEvent.status === 'pending' && 
                user?.id === selectedEvent.swami?.user_id && (
                <div className="flex gap-2">
                  <Button 
                    variant="ghost"
                    className="flex-1 text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => rejectSessionMutation.mutate(selectedEvent.id)}
                    disabled={rejectSessionMutation.isPending || approveSessionMutation.isPending}
                  >
                    <AlertCircle className="h-4 w-4 mr-2" />
                    {rejectSessionMutation.isPending ? 'Rejecting...' : 'Reject'}
                  </Button>
                  <Button 
                    variant="default"
                    className="flex-1"
                    onClick={() => approveSessionMutation.mutate(selectedEvent.id)}
                    disabled={approveSessionMutation.isPending || rejectSessionMutation.isPending}
                  >
                    <Check className="h-4 w-4 mr-2" />
                    {approveSessionMutation.isPending ? 'Approving...' : 'Approve'}
                  </Button>
                </div>
              )}

              {/* Join button for accepted private sessions */}
              {selectedEvent.event_type === 'private_session' && selectedEvent.status === 'accepted' && (
                <Button 
                  className="w-full"
                  onClick={() => {
                    if (canJoinEventUtil(selectedEvent) && selectedEvent.livekit_room_id) {
                      navigate(`/session/${selectedEvent.livekit_room_id}`);
                    }
                  }}
                  disabled={!canJoinEventUtil(selectedEvent)}
                >
                  <Video className="h-4 w-4 mr-2" />
                  {getJoinButtonText(selectedEvent)}
                </Button>
              )}

              {/* Registration buttons only for group events, not private sessions */}
              {/* Swamijis skip registration and go directly to Join; others see standard registration flow */}
              {selectedEvent.event_type !== 'private_session' && (
                <div className="space-y-2">
                  {(() => {
                    const now = new Date();
                    const eventStart = new Date(selectedEvent.start_datetime);
                    const eventEnd = new Date(selectedEvent.end_datetime);
                    const isOngoing = now >= eventStart && now <= eventEnd;
                    const isCompleted = now > eventEnd;
                    
                    return (
                      <>
                        {selectedEvent.created_by === user?.id || 
                          (userRole === 'organization_admin' && userOrganization?.organization_id === selectedEvent.organization_id) ? (
                          // Host sees Start Session button
                          <Button
                            className="w-full"
                            onClick={() => {
                              if (canJoinEventUtil(selectedEvent) && selectedEvent.livekit_room_id) {
                                navigate(`/session/${selectedEvent.livekit_room_id}`);
                              }
                            }}
                            disabled={!canJoinEventUtil(selectedEvent)}
                          >
                            <Video className="h-4 w-4 mr-2" />
                            {getJoinButtonText(selectedEvent).replace('Join', 'Start')}
                          </Button>
                        ) : userRole === 'swamiji' ? (
                          // Swamijis see Join button directly, no registration needed
                          <Button
                            className="w-full"
                            onClick={() => {
                              if (canJoinEventUtil(selectedEvent) && selectedEvent.livekit_room_id) {
                                navigate(`/session/${selectedEvent.livekit_room_id}`);
                              }
                            }}
                            disabled={!canJoinEventUtil(selectedEvent)}
                          >
                            <Video className="h-4 w-4 mr-2" />
                            {getJoinButtonText(selectedEvent)}
                          </Button>
                        ) : selectedEvent.registration_required && isSelectedEventRegistered(selectedEvent) ? (
                          // Registered participant sees Join button and cancel option
                          <>
                            <div className="flex items-center gap-2 text-sm text-primary">
                              <CheckCircle className="h-4 w-4" />
                              <span>You are registered for this event</span>
                            </div>
                            {isCompleted ? (
                              <Button 
                                variant="secondary"
                                className="w-full"
                                disabled
                              >
                                ✓ Event Completed
                              </Button>
                            ) : (
                            <Button 
                              className="w-full"
                              onClick={() => {
                                if (canJoinEventUtil(selectedEvent) && selectedEvent.livekit_room_id) {
                                  navigate(`/session/${selectedEvent.livekit_room_id}`);
                                }
                              }}
                              disabled={!canJoinEventUtil(selectedEvent)}
                            >
                              <Video className="h-4 w-4 mr-2" />
                              {getJoinButtonText(selectedEvent)}
                            </Button>
                            )}
                            <Button 
                              variant="outline" 
                              className="w-full"
                              onClick={(e) => { e.stopPropagation(); console.log('EventCalendar: cancel registration clicked', { eventId: selectedEvent.id, userId: user?.id }); unregisterMutation.mutate(selectedEvent.id); }}
                              disabled={unregisterMutation.isPending || now >= eventStart}
                            >
                              {unregisterMutation.isPending ? 'Unregistering...' : 'Cancel Registration'}
                            </Button>
                          </>
                        ) : (
                          // Non-registered participant
                          <>
                            {isCompleted ? (
                              <Button 
                                variant="secondary"
                                className="w-full"
                                disabled
                              >
                                ✓ Event Completed
                              </Button>
                            ) : isOngoing && selectedEvent.registration_required ? (
                              // For ongoing registration-required events where user is not registered
                              <div className="text-destructive text-sm font-medium">
                                Event Closed
                              </div>
                            ) : isOngoing ? (
                              // For ongoing non-registration-required events
                              selectedEvent.livekit_room_id ? (
                                <Button 
                                  className="w-full"
                                  onClick={() => {
                                    if (canJoinEventUtil(selectedEvent) && selectedEvent.livekit_room_id) {
                                      navigate(`/session/${selectedEvent.livekit_room_id}`);
                                    }
                                  }}
                                  disabled={!canJoinEventUtil(selectedEvent)}
                                >
                                  <Video className="h-4 w-4 mr-2" />
                                  Join Live
                                </Button>
                              ) : (
                                <span className="text-sm text-muted-foreground">No session link available</span>
                              )
                            ) : selectedEvent.registration_required ? (
                              <Button 
                                className="w-full"
                                onClick={() => registerMutation.mutate(selectedEvent.id)}
                                disabled={registerMutation.isPending || !user || isCompleted}
                              >
                                {registerMutation.isPending ? 'Registering...' : 'Register for Event'}
                              </Button>
                            ) : (
                              // If registration is not required, offer a direct Join button when available
                              selectedEvent.livekit_room_id ? (
                                <Button 
                                  className="w-full"
                                  onClick={() => {
                                    if (canJoinEventUtil(selectedEvent) && selectedEvent.livekit_room_id) {
                                      navigate(`/session/${selectedEvent.livekit_room_id}`);
                                    }
                                  }}
                                  disabled={!canJoinEventUtil(selectedEvent)}
                                >
                                  <Video className="h-4 w-4 mr-2" />
                                  {isOngoing ? 'Join Live' : getJoinButtonText(selectedEvent)}
                                </Button>
                              ) : (
                                <div className="text-sm text-muted-foreground">No registration required</div>
                              )
                            )}
                          </>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              {/* Organization Admin: Delete Event or Show Completed Status */}
              {userRole === 'organization_admin' && selectedEvent.status !== 'cancelled' && !canJoinEventUtil(selectedEvent) && (
                <div className="mt-4 pt-4 border-t">
                  {(() => {
                    const now = new Date();
                    const eventStart = new Date(selectedEvent.start_datetime);
                    const eventEnd = new Date(selectedEvent.end_datetime);
                    const isOngoing = now >= eventStart && now <= eventEnd;
                    const isCompleted = now > eventEnd;
                    
                    if (isCompleted) {
                      return (
                        <Button
                          variant="secondary"
                          className="w-full"
                          disabled
                        >
                          ✓ Event Completed
                        </Button>
                      );
                    }
                    
                    return (
                      <Button
                        variant="destructive"
                        className="w-full"
                        onClick={() => {
                          if (confirm('Are you sure you want to delete this event? This action cannot be undone.')) {
                            cancelEventMutation.mutate(selectedEvent.id);
                          }
                        }}
                        disabled={cancelEventMutation.isPending || isOngoing}
                        title={isOngoing ? 'Cannot delete while event is ongoing' : ''}
                      >
                        {cancelEventMutation.isPending ? 'Deleting...' : 'Delete Event'}
                      </Button>
                    );
                  })()}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
