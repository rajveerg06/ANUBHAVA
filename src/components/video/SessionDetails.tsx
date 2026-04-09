import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/auth/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Edit, Calendar, Clock, User, Users, StopCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { formatLocalTime } from '@/lib/utils';

interface SessionDetailsProps {
  sessionId: string;
  livekitRoomId?: string;
}

export default function SessionDetails({ sessionId, livekitRoomId }: SessionDetailsProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    title: '',
    description: '',
    status: '',
  });

  React.useEffect(() => {
    console.log('[SessionDetails] Mounted with props:', { sessionId, livekitRoomId });
  }, [sessionId, livekitRoomId]);

  const { data: session, isLoading, error } = useQuery({
    queryKey: ['session-details', sessionId],
    queryFn: async () => {
      // Try to get from private_sessions first
      let sessionData: any = null;
      let hostUserId: string | null = null;
      
      const { data: privateSession } = await supabase
        .from('private_sessions')
        .select('*')
        .eq('id', sessionId)
        .maybeSingle();
      
      if (privateSession) {
        sessionData = { ...privateSession, session_type: 'private_session' };
        hostUserId = privateSession.swami_id;
      } else {
        // Try events table
        const { data: event } = await supabase
          .from('events')
          .select('*')
          .eq('id', sessionId)
          .maybeSingle();
        
        if (event) {
          sessionData = { ...event, session_type: 'event' };
          hostUserId = event.created_by;
        } else {
          // If not found, just return null (don't throw error)
          return null;
        }
      }

      // Get the host profile
      const { data: hostProfile } = await supabase
        .from('profiles')
        .select('full_name, email')
        .eq('user_id', hostUserId)
        .single();

      // Get participant count from event_participants
      const { count: participantCount } = await supabase
        .from('event_participants')
        .select('*', { count: 'exact', head: true })
        .eq('session_id', sessionId)
        .is('left_at', null);

      // Get participants list
      const { data: participants } = await supabase
        .from('event_participants')
        .select(`
          id,
          participant_id,
          joined_at,
          is_moderator
        `)
        .eq('session_id', sessionId)
        .is('left_at', null)
        .order('joined_at', { ascending: false });

      return {
        ...sessionData,
        host: hostProfile,
        participant_count: participantCount || 0,
        participants: participants || [],
      };
    },
    retry: 1,
  });

  const updateMutation = useMutation({
    mutationFn: async (updates: any) => {
      // Determine which table to update based on session data
      const table = session?.seeker_id ? 'private_sessions' : 'events';
      const { error } = await supabase
        .from(table)
        .update(updates)
        .eq('id', sessionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['session-details', sessionId] });
      setIsEditing(false);
      toast({
        title: "Session Updated",
        description: "Session details have been updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleEditClick = () => {
    if (session) {
      setEditData({
        title: session.title || '',
        description: session.description || '',
        status: session.status || '',
      });
      setIsEditing(true);
    }
  };

  const handleSave = () => {
    updateMutation.mutate(editData);
  };

  const endSessionMutation = useMutation({
    mutationFn: async () => {
      // Determine which table to update
      const table = session?.seeker_id ? 'private_sessions' : 'events';
      const { error } = await supabase
        .from(table)
        .update({ status: 'ended' })
        .eq('id', sessionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['session-details', sessionId] });
      toast({
        title: "Session Ended",
        description: "The session has been ended successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Check if user can end session (host, facilitator, or org admin)
  const canEndSession = session && user && (
    session.swami_id === user.id || 
    // Additional role checks would go here
    false
  );

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-muted rounded w-3/4"></div>
            <div className="h-4 bg-muted rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !session) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-sm text-muted-foreground">Session details unavailable</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Session Details</CardTitle>
        <div className="flex gap-2">
          {canEndSession && session.status !== 'ended' && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm">
                  <StopCircle className="h-4 w-4 mr-2" />
                  End Session
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>End Session</AlertDialogTitle>
                  <AlertDialogDescription>
                    Are you sure you want to end this session? Participants will no longer be able to join.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => endSessionMutation.mutate()}>
                    End Session
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          <Dialog open={isEditing} onOpenChange={setIsEditing}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" onClick={handleEditClick}>
                <Edit className="h-4 w-4 mr-2" />
                Edit Session
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col p-0">
            <DialogHeader className="bg-gradient-sunrise text-white px-6 py-4 rounded-t-lg shrink-0">
              <DialogTitle className="text-white">Edit Session Details</DialogTitle>
            </DialogHeader>
            <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">
              <div>
                <Label htmlFor="title">Session Title</Label>
                <Input
                  id="title"
                  value={editData.title}
                  onChange={(e) => setEditData({ ...editData, title: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={editData.description}
                  onChange={(e) => setEditData({ ...editData, description: e.target.value })}
                  rows={3}
                />
              </div>
              <div>
                <Label htmlFor="status">Status</Label>
                <Select value={editData.status} onValueChange={(value) => setEditData({ ...editData, status: value })}>
                  <SelectTrigger className="bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-background">
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                    <SelectItem value="live">Live</SelectItem>
                    <SelectItem value="ended">Ended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter className="px-6 py-4 bg-muted border-t shrink-0">
              <Button variant="outline" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold text-lg">{session.title}</h3>
            <Badge variant={session.status === 'live' ? 'destructive' : 'secondary'}>
              {session.status}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">{session.description}</p>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <User className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="font-medium">Host</p>
              <p className="text-muted-foreground">{session.host?.full_name || 'Unknown'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="font-medium">Scheduled Time</p>
              <p className="text-muted-foreground">
                {(session.scheduled_at || session.start_datetime) 
                  ? formatLocalTime(session.scheduled_at || session.start_datetime, {
                      year: 'numeric', 
                      month: 'long', 
                      day: 'numeric', 
                      hour: 'numeric', 
                      minute: '2-digit',
                      hour12: true 
                    })
                  : 'Not scheduled'}
              </p>
            </div>
          </div>

          {session.duration_minutes && (
            <div className="flex items-center gap-2 text-sm">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="font-medium">Duration</p>
                <p className="text-muted-foreground">{session.duration_minutes} minutes</p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-sm">
            <Users className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="font-medium">Participants</p>
              <p className="text-muted-foreground">
                {session.participant_count}{session.max_participants ? `/${session.max_participants}` : ''}
              </p>
            </div>
          </div>
        </div>

        {session.participants && session.participants.length > 0 && (
          <div className="border-t pt-4">
            <p className="font-medium text-sm mb-3">Active Participants</p>
            <ScrollArea className="h-48">
              <div className="space-y-2">
                {session.participants.map((participant: any) => (
                  <div key={participant.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-accent/50">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>
                        {participant.profiles?.full_name?.charAt(0) || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {participant.profiles?.full_name || 'Unknown'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {participant.joined_at 
                          ? `Joined ${format(new Date(participant.joined_at), 'h:mm a')}`
                          : 'Active'}
                      </p>
                    </div>
                    {participant.is_moderator && (
                      <Badge variant="secondary" className="text-xs">Moderator</Badge>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}

        <div className="border-t pt-4">
          <Button onClick={() => {
            console.log('[SessionDetails] Join button clicked', { livekitRoomId, sessionId, navigateTo: `/join/${livekitRoomId || sessionId}` });
            navigate(`/join/${livekitRoomId || sessionId}`);
          }} className="w-full">
            Join Session
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
