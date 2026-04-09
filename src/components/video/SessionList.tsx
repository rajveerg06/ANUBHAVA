import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Video, 
  Calendar, 
  Clock, 
  Users, 
  Play, 
  Eye,
  AlertCircle,
  CheckCircle2 
} from 'lucide-react';
import { format, isAfter, isBefore, differenceInMinutes } from 'date-fns';
import { formatLocalTime } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/components/auth/AuthContext';
import { supabase } from '@/integrations/supabase/client';

interface Session {
  id: string;
  title: string;
  description: string;
  scheduled_at: string;
  duration_minutes: number;
  max_participants: number;
  session_type: 'public' | 'private';
  status: 'scheduled' | 'live' | 'ended';
  swami_id: string;
  profiles?: {
    full_name: string;
    email: string;
  };
  participant_count?: number;
  registration_required?: boolean;
  livekit_room_id?: string | null;
  max_attendees?: number;
}

interface SessionListProps {
  userRole: 'swami' | 'devotee';
  onJoinSession: (sessionId: string, sessionTitle: string) => void;
  onViewDetails?: (sessionId: string) => void;
  showOnlyMySessions?: boolean;
}

const SessionList: React.FC<SessionListProps> = ({ 
  userRole, 
  onJoinSession,
  onViewDetails,
  showOnlyMySessions = false 
}) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [registeredSessionIds, setRegisteredSessionIds] = useState<string[]>([]);

  useEffect(() => {
    fetchSessions();
    
    // Set up real-time subscription for session updates
    const subscription = supabase
      .channel('events_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'events' },
        () => fetchSessions()
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [showOnlyMySessions, user]);

  // Keep track of which sessions the current user is registered for
  useEffect(() => {
    const fetchRegistrations = async () => {
      if (!user?.id || sessions.length === 0) {
        setRegisteredSessionIds([]);
        return;
      }

      try {
        const eventIds = sessions.map(s => s.id);
        const { data, error } = await supabase
          .from('event_registrations')
          .select('event_id')
          .eq('user_id', user.id)
          .in('event_id', eventIds);

        if (error) {
          console.error('SessionList: error fetching registrations', error);
          setRegisteredSessionIds([]);
          return;
        }

        setRegisteredSessionIds((data || []).map((r: any) => r.event_id));
      } catch (err) {
        console.error('SessionList: exception fetching registrations', err);
        setRegisteredSessionIds([]);
      }
    };

    fetchRegistrations();
  }, [sessions, user]);

  const fetchSessions = async () => {
    try {
      let query = supabase
        .from('events')
        .select(`
          id,
          title,
          description,
          start_datetime,
          end_datetime,
          event_type,
          status,
          created_by
        `)
        .order('start_datetime', { ascending: true });

      if (showOnlyMySessions && user) {
        query = query.eq('created_by', user.id);
      } else {
        // For devotees, show only public sessions
        query = query.eq('is_private', false);
      }

      const { data, error } = await query;

      if (error) throw error;
      
      // Calculate duration and map to Session interface with proper typing
      const typedData = (data || []) as Array<{
        id: string;
        title: string;
        description?: string;
        start_datetime: string;
        end_datetime: string;
        is_private?: boolean;
        max_attendees?: number;
        created_by: string;
        status: string;
        participant_count?: number;
        registration_required?: boolean;
        livekit_room_id?: string | null;
      }>;
      
      setSessions(typedData.map(session => {
        const start = new Date(session.start_datetime);
        const end = new Date(session.end_datetime);
        const duration = Math.round((end.getTime() - start.getTime()) / 60000);
        
        return {
          id: session.id,
          title: session.title,
          description: session.description || '',
          scheduled_at: session.start_datetime,
          duration_minutes: duration,
          max_participants: session.max_attendees || 50, // Default value
          session_type: session.is_private ? 'private' : 'public',
          status: session.status as 'scheduled' | 'live' | 'ended',
          swami_id: session.created_by,
          profiles: { full_name: 'Host', email: '' },
          participant_count: session.participant_count || 0,
          registration_required: !!session.registration_required,
          livekit_room_id: session.livekit_room_id || null,
        };
      }));
    } catch (error) {
      console.error('Error fetching sessions:', error);
      toast({
        title: "Error",
        description: "Failed to load sessions. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getSessionStatus = (session: Session) => {
    // Check if session has been manually ended
    if (session.status === 'ended') {
      return { status: 'ended', color: 'secondary', label: 'Session Ended' };
    }

    if (session.status === 'live') {
      return { status: 'live', color: 'destructive', label: 'Live Now' };
    }

    const now = new Date();
    const scheduledTime = new Date(session.scheduled_at);

    if (isBefore(now, scheduledTime)) {
      const minutesUntil = differenceInMinutes(scheduledTime, now);
      if (minutesUntil <= 15) {
        return { status: 'starting-soon', color: 'default', label: 'Starting Soon' };
      }
      return { status: 'scheduled', color: 'outline', label: 'Scheduled' };
    }

    return { status: 'available', color: 'default', label: 'Available' };
  };

  const handleJoinSession = (sessionId: string, sessionTitle: string) => {
    onJoinSession(sessionId, sessionTitle);
  };

  const formatSessionTime = (scheduledAt: string, duration: number) => {
    const startTime = new Date(scheduledAt);
    const endTime = new Date(startTime.getTime() + duration * 60000);
    
    return {
      date: formatLocalTime(startTime, { year: 'numeric', month: 'short', day: 'numeric' }),
      time: `${formatLocalTime(startTime, { hour: 'numeric', minute: '2-digit', hour12: true })} - ${formatLocalTime(endTime, { hour: 'numeric', minute: '2-digit', hour12: true })}`,
      duration: `${duration} min`
    };
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="space-y-4">
                <div className="flex items-center space-x-4">
                  <Skeleton className="h-12 w-12 rounded-full" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                </div>
                <Skeleton className="h-20 w-full" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Video className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">No Sessions Found</h3>
          <p className="text-muted-foreground">
            {showOnlyMySessions 
              ? "You haven't scheduled any sessions yet."
              : "No live sessions are currently available."
            }
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {sessions.map((session) => {
        const statusInfo = getSessionStatus(session);
        const timeInfo = formatSessionTime(session.scheduled_at, session.duration_minutes);
        const isOwnSession = user?.id === session.swami_id;

        // Determine whether the current user is registered for this session
        const isUserRegistered = registeredSessionIds.includes(session.id);

        return (
          <Card key={session.id} className="overflow-hidden">
            <CardContent className="p-6">
              <div className="space-y-4">
                {/* Session Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback>
                        {session.profiles?.full_name?.charAt(0) || 'S'}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <h3 className="font-semibold text-lg">{session.title}</h3>
                      <p className="text-sm text-muted-foreground">
                        by {session.profiles?.full_name || 'Swami'}
                      </p>
                    </div>
                  </div>
                  <Badge variant={statusInfo.color as 'default' | 'destructive' | 'outline' | 'secondary'} className="gap-1">
                    {statusInfo.status === 'live' && <div className="h-2 w-2 bg-red-500 rounded-full animate-pulse" />}
                    {statusInfo.status === 'starting-soon' && <AlertCircle className="h-3 w-3" />}
                    {statusInfo.status === 'ended' && <CheckCircle2 className="h-3 w-3" />}
                    {statusInfo.label}
                  </Badge>
                </div>

                {/* Session Details */}
                <div className="space-y-2">
                  {session.description && (
                    <p className="text-sm text-muted-foreground">{session.description}</p>
                  )}
                  
                  <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      {timeInfo.date}
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      {timeInfo.time}
                    </div>
                    <div className="flex items-center gap-1">
                      <Users className="h-4 w-4" />
                      {session.participant_count || 0}/{session.max_participants} participants
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-2 border-t">
                  <div className="flex gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {session.session_type === 'public' ? 'Public' : 'Private'}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      {timeInfo.duration}
                    </Badge>
                  </div>

                  <div className="flex gap-2">
                    {statusInfo.status === 'ended' && (
                      <Button 
                        disabled
                        variant="secondary"
                        className="gap-2"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Session Ended
                      </Button>
                    )}
                    
                    {statusInfo.status === 'live' && !isOwnSession && (
                      <Button 
                        onClick={() => handleJoinSession(session.id, session.title)}
                        className="gap-2"
                        variant="destructive"
                        disabled={session.registration_required && !isUserRegistered}
                        title={session.registration_required && !isUserRegistered ? 'You must register to join this session' : ''}
                      >
                        <Play className="h-4 w-4" />
                        Join Live
                      </Button>
                    )}
                    
                    {(statusInfo.status === 'starting-soon' || statusInfo.status === 'available') && !isOwnSession && (
                      <Button 
                        onClick={() => handleJoinSession(session.id, session.title)}
                        className="gap-2"
                        disabled={session.registration_required && !isUserRegistered}
                        title={session.registration_required && !isUserRegistered ? 'You must register to join this session' : ''}
                      >
                        <Video className="h-4 w-4" />
                        Join Session
                      </Button>
                    )}
                    
                    {statusInfo.status === 'scheduled' && !isOwnSession && (
                      <Button 
                        variant="outline" 
                        className="gap-2"
                        onClick={() => onViewDetails?.(session.id)}
                      >
                        <Eye className="h-4 w-4" />
                        View Details
                      </Button>
                    )}

                    {isOwnSession && userRole === 'swami' && (
                      <Button 
                        onClick={() => handleJoinSession(session.id, session.title)}
                        className="gap-2"
                        variant={statusInfo.status === 'live' ? 'destructive' : 'default'}
                      >
                        <Video className="h-4 w-4" />
                        {statusInfo.status === 'live' ? 'Manage' : statusInfo.status === 'ended' ? 'View' : 'Start'}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default SessionList;