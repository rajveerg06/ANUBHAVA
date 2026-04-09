import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Video, Calendar, Users, MapPin, Clock } from "lucide-react";
import { format } from "date-fns";
import { formatLocalTime } from "@/lib/utils";

interface LiveSessionsHubProps {
  onBack: () => void;
  onJoinSession: (sessionId: string, title: string) => void;
  onViewDetails: (sessionId: string) => void;
}

export const LiveSessionsHub = ({ onBack, onJoinSession, onViewDetails }: LiveSessionsHubProps) => {
  const [selectedOrganization, setSelectedOrganization] = useState<string>("all");
  const [selectedSwamiji, setSelectedSwamiji] = useState<string>("all");
  const [sessionTypeFilter, setSessionTypeFilter] = useState<string>("all");
  const [currentTime, setCurrentTime] = useState(new Date());

  // Update current time every minute to enable join buttons at the right time
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000); // Update every minute

    return () => clearInterval(interval);
  }, []);

  // Helper to check if session can be joined (time-based)
  const canJoinSession = (session: any) => {
    if (!session.scheduled_at) return false;
    const eventStart = new Date(session.scheduled_at);
    return currentTime >= eventStart;
  };

  // Helper to get join button text based on session status and time
  const getJoinButtonText = (session: any) => {
    if (!canJoinSession(session)) {
      const eventStart = new Date(session.scheduled_at);
      const timeUntilStart = eventStart.getTime() - currentTime.getTime();
      const minutesUntilStart = Math.ceil(timeUntilStart / (1000 * 60));
      
      if (minutesUntilStart <= 60) {
        return `Starts in ${minutesUntilStart} minute${minutesUntilStart !== 1 ? 's' : ''}`;
      } else {
        const hoursUntilStart = Math.ceil(minutesUntilStart / 60);
        return `Starts in ${hoursUntilStart} hour${hoursUntilStart !== 1 ? 's' : ''}`;
      }
    }
    
    return session.status === 'live' ? 'Join Now' : 'Join Session';
  };

  // Fetch organizations
  const { data: organizations } = useQuery({
    queryKey: ['organizations-for-filter'],
    queryFn: async () => {
      const { data } = await supabase
        .from('organizations')
        .select('id, name')
        .eq('status', 'approved')
        .order('name');
      return data || [];
    },
  });

  // Fetch swamijis (filtered by organization if selected)
  const { data: swamijis } = useQuery({
    queryKey: ['swamijis-for-filter', selectedOrganization],
    queryFn: async () => {
      let query = supabase
        .from('profiles')
        .select('user_id, full_name, organization_id')
        .not('organization_id', 'is', null);

      if (selectedOrganization !== "all") {
        query = query.eq('organization_id', selectedOrganization);
      }

      // Filter to only swamijis
      const { data: profiles } = await query;
      if (!profiles) return [];

      const userIds = profiles.map(p => p.user_id);
      const { data: roles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'swamiji')
        .in('user_id', userIds);

      const swamijiIds = new Set(roles?.map(r => r.user_id) || []);
      return profiles.filter(p => swamijiIds.has(p.user_id));
    },
    enabled: !!organizations,
  });

  // Fetch live and upcoming events (replacing live_sessions)
  const { data: liveSessions, isLoading: loadingSessions } = useQuery({
    queryKey: ['live-sessions-hub', selectedOrganization, selectedSwamiji, sessionTypeFilter],
    queryFn: async () => {
      let query = supabase
        .from('events')
        .select(`
          *,
          creator:profiles!created_by(user_id, full_name, organization_id)
        `)
        .eq('is_virtual', true)
        .eq('is_private', false)
        .gte('start_datetime', new Date().toISOString())
        .in('status', ['scheduled', 'live']);

      if (sessionTypeFilter !== "all") {
        query = query.eq('event_type', sessionTypeFilter);
      }

      const { data } = await query.order('start_datetime', { ascending: true });
      
      // Apply client-side filtering for organization and creator
      let filtered = data || [];
      
      if (selectedOrganization !== "all") {
        filtered = filtered.filter((event: any) => 
          event.organization_id === selectedOrganization
        );
      }

      if (selectedSwamiji !== "all") {
        filtered = filtered.filter((event: any) => 
          event.created_by === selectedSwamiji
        );
      }

      return filtered.map((event: any) => ({
        ...event,
        swami: event.creator,
        scheduled_at: event.start_datetime,
        session_type: event.event_type,
      }));
    },
  });

  // Fetch events
  const { data: events, isLoading: loadingEvents } = useQuery({
    queryKey: ['events-hub', selectedOrganization],
    queryFn: async () => {
      let query = supabase
        .from('events')
        .select('*, organization:organizations(*)')
        .gte('start_datetime', new Date().toISOString())
        .eq('status', 'published');

      if (selectedOrganization !== "all") {
        query = query.eq('organization_id', selectedOrganization);
      }

      const { data } = await query.order('start_datetime', { ascending: true });
      return data || [];
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold bg-gradient-sunrise bg-clip-text text-transparent">
            Live Sessions & Events
          </h2>
          <p className="text-muted-foreground mt-1">
            Join live sessions and discover upcoming events
          </p>
        </div>
        <Button onClick={onBack} variant="outline">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>
      </div>

      {/* Filter Section */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
          <CardDescription>
            Filter sessions and events by organization, teacher, and type
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Organization</label>
              <Select value={selectedOrganization} onValueChange={setSelectedOrganization}>
                <SelectTrigger>
                  <SelectValue placeholder="All Organizations" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Organizations</SelectItem>
                  {organizations?.map((org) => (
                    <SelectItem key={org.id} value={org.id}>
                      {org.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Teacher</label>
              <Select value={selectedSwamiji} onValueChange={setSelectedSwamiji}>
                <SelectTrigger>
                  <SelectValue placeholder="All Teachers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Teachers</SelectItem>
                  {swamijis?.map((swami) => (
                    <SelectItem key={swami.user_id} value={swami.user_id}>
                      {swami.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Session Type</label>
              <Select value={sessionTypeFilter} onValueChange={setSessionTypeFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="public">Public Sessions</SelectItem>
                  <SelectItem value="private">Private Sessions</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Live Sessions Section */}
      <div>
        <h3 className="text-xl font-semibold mb-4">Live & Upcoming Sessions</h3>
        {loadingSessions ? (
          <p className="text-muted-foreground">Loading sessions...</p>
        ) : liveSessions && liveSessions.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {liveSessions.map((session: any) => (
              <Card key={session.id} className="flex flex-col">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg">{session.title}</CardTitle>
                    <Badge variant={session.status === 'live' ? 'destructive' : 'default'}>
                      {session.status === 'live' ? 'LIVE' : 'Scheduled'}
                    </Badge>
                  </div>
                  <CardDescription className="line-clamp-2">
                    {session.description}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1">
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Users className="h-4 w-4" />
                      <span>{session.swami?.full_name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      <span>{formatLocalTime(session.scheduled_at, { 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric', 
                        hour: 'numeric', 
                        minute: '2-digit',
                        hour12: true 
                      })}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Video className="h-4 w-4" />
                      <span className="capitalize">{session.session_type}</span>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <Button
                      onClick={() => onJoinSession(session.id, session.title)}
                      className="flex-1"
                      variant={session.status === 'live' ? 'default' : 'outline'}
                      disabled={!canJoinSession(session)}
                    >
                      {getJoinButtonText(session)}
                    </Button>
                    <Button
                      onClick={() => onViewDetails(session.id)}
                      variant="outline"
                      size="icon"
                    >
                      <ArrowLeft className="h-4 w-4 rotate-180" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <Video className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No live sessions found matching your filters.</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Upcoming Events Section */}
      <div>
        <h3 className="text-xl font-semibold mb-4">Upcoming Events</h3>
        {loadingEvents ? (
          <p className="text-muted-foreground">Loading events...</p>
        ) : events && events.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event: any) => (
              <Card key={event.id} className="flex flex-col">
                <CardHeader>
                  <CardTitle className="text-lg">{event.title}</CardTitle>
                  <CardDescription className="line-clamp-2">
                    {event.description}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1">
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>{format(new Date(event.start_datetime), 'PPp')}</span>
                    </div>
                    {event.location && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <MapPin className="h-4 w-4" />
                        <span>{event.location}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Users className="h-4 w-4" />
                      <span className="capitalize">{event.event_type}</span>
                    </div>
                  </div>
                  <Button
                    onClick={() => onViewDetails(event.id)}
                    className="w-full mt-4"
                    variant="outline"
                  >
                    View Details
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No upcoming events found matching your filters.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};
