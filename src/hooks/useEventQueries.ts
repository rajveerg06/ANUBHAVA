import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/auth/AuthContext';

type EventData = {
  id: string;
  title: string;
  start_datetime: string;
  end_datetime: string;
  livekit_room_id: string | null;
  is_live: boolean;
  event_type: string;
  is_private: boolean;
  registration_required: boolean;
  created_by: string;
};

export const useEventQueries = () => {
  const { user } = useAuth();

  // Single comprehensive query for all events data
  const allEventsData = useQuery({
    queryKey: ['all-events-data', user?.id],
    queryFn: async () => {
      const now = new Date();
      const tenMinutesFromNow = new Date(now.getTime() + 10 * 60 * 1000);

      // Get all relevant events in one query
      const { data: events, error } = await supabase
        .from('events')
        .select(`
          id,
          title,
          start_datetime,
          end_datetime,
          livekit_room_id,
          is_live,
          event_type,
          is_private,
          registration_required,
          created_by
        `)
        .gte('end_datetime', now.toISOString()) // Get events that haven't ended yet
        .order('start_datetime', { ascending: true })
        .limit(200); // Reasonable limit to prevent excessive data

      if (error) throw error;
      if (!events) return { events: [], registrations: [], userRegistrations: [] };

      const eventIds = events.map(e => e.id);

      // Get all registration counts for these events
      const { data: allRegistrations } = await supabase
        .from('event_registrations')
        .select('event_id, user_id')
        .in('event_id', eventIds);

      // Get user's specific registrations
      let userRegistrations = [];
      if (user?.id) {
        const { data: userRegs } = await supabase
          .from('event_registrations')
          .select('event_id')
          .eq('user_id', user.id)
          .in('event_id', eventIds);
        userRegistrations = userRegs || [];
      }

      return {
        events: events || [],
        registrations: allRegistrations || [],
        userRegistrations: userRegistrations || []
      };
    },
    enabled: true,
    refetchInterval: 30000, // Refetch every 30 seconds for real-time updates
    staleTime: 15000,
  });

  // Process the data into different categories
  const processedData = allEventsData.data ? {
    events: allEventsData.data.events,
    registrations: allEventsData.data.registrations,
    userRegistrations: allEventsData.data.userRegistrations
  } : {
    events: [],
    registrations: [],
    userRegistrations: []
  };

  // Create registration count map
  const regCountMap = new Map();
  processedData.registrations.forEach(reg => {
    regCountMap.set(reg.event_id, (regCountMap.get(reg.event_id) || 0) + 1);
  });

  // Create user registration set
  const userRegisteredEventIds = new Set(processedData.userRegistrations.map(r => r.event_id));

  // Separate events into categories
  const now = new Date();
  const tenMinutesFromNow = new Date(now.getTime() + 10 * 60 * 1000);

  // Helper function to enrich event with registration data
  const enrichEvent = (event: EventData) => ({
    ...event,
    registered_by_current_user: userRegisteredEventIds.has(event.id),
    registration_count: regCountMap.get(event.id) || 0
  });

  // 1. Registered events count (events user is registered for or created)
  const registeredEventsCount = processedData.events.filter(event => {
    const isRegistered = userRegisteredEventIds.has(event.id);
    const isCreator = user?.id === event.created_by && !event.registration_required;
    return (isRegistered || isCreator) && new Date(event.end_datetime) > now;
  }).length;

  // 2. Upcoming events count (all upcoming events)
  const upcomingEventsCount = processedData.events.filter(event =>
    new Date(event.start_datetime) >= now && new Date(event.end_datetime) > now
  ).length;

  // 3. Registered events details (user's registered/created events)
  const registeredEventsDetails = processedData.events
    .filter(event => {
      const isRegistered = userRegisteredEventIds.has(event.id);
      const isCreator = user?.id === event.created_by && !event.registration_required;
      return (isRegistered || isCreator) && new Date(event.end_datetime) > now;
    })
    .map(enrichEvent)
    .sort((a, b) => new Date(a.start_datetime).getTime() - new Date(b.start_datetime).getTime());

  // 4. Ongoing events details (events currently happening or starting within 10 minutes)
  const ongoingEventsDetails = processedData.events
    .filter(event => {
      const startTime = new Date(event.start_datetime);
      const endTime = new Date(event.end_datetime);
      const isOngoing = startTime <= now && endTime > now;
      const startsSoon = startTime <= tenMinutesFromNow && startTime > now && endTime > now;
      return isOngoing || startsSoon;
    })
    .filter(event => {
      // Only show if user is registered OR registration is not required
      return userRegisteredEventIds.has(event.id) || !event.registration_required;
    })
    .map(enrichEvent)
    .sort((a, b) => new Date(a.start_datetime).getTime() - new Date(b.start_datetime).getTime());

  // 5. Upcoming events details (events starting more than 10 minutes from now)
  const upcomingEventsDetails = processedData.events
    .filter(event => {
      const startTime = new Date(event.start_datetime);
      return startTime > tenMinutesFromNow;
    })
    .filter(event => {
      // Only show if user is registered OR registration is not required
      return userRegisteredEventIds.has(event.id) || !event.registration_required;
    })
    .map(enrichEvent)
    .sort((a, b) => new Date(a.start_datetime).getTime() - new Date(b.start_datetime).getTime());

  // 6. Active events (ongoing events with live sessions that user can join)
  const activeEvents = processedData.events
    .filter(event => {
      const isOngoing = new Date(event.start_datetime) <= now && new Date(event.end_datetime) > now;
      const hasLiveSession = event.livekit_room_id && event.livekit_room_id.trim() !== '';
      const isRegistered = userRegisteredEventIds.has(event.id);
      return isOngoing && hasLiveSession && (isRegistered || !event.registration_required);
    })
    .map(event => ({
      id: event.id,
      title: event.title,
      start_datetime: event.start_datetime,
      end_datetime: event.end_datetime,
      livekit_room_id: event.livekit_room_id,
      is_live: event.is_live,
      event_type: event.event_type,
      created_by: event.created_by
    }));

  // 6. Unregistered events details (events that don't require registration)
  const unregisteredEventDetails = processedData.events
    .filter(event => event.registration_required === false && new Date(event.end_datetime) > now)
    .map(enrichEvent)
    .sort((a, b) => new Date(a.start_datetime).getTime() - new Date(b.start_datetime).getTime());

  return {
    registeredEventsCount,
    upcomingEventsCount,
    registeredEventsDetails,
    ongoingEventsDetails,
    upcomingEventsDetails,
    activeEvents,
    unregisteredEventDetails,
    // Expose the raw query for loading/error states if needed
    allEventsQuery: allEventsData
  };
};