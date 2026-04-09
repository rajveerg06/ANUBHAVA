import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Video, Calendar, User, Clock, Edit, CheckCircle, XCircle, Eye, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';

interface SessionMonitoringProps {
  organizationId: string;
}

// Typed session shape for monitoring
interface SessionData {
  id: string;
  title?: string;
  description?: string;
  status?: string;
  seeker_id?: string;
  swami_id?: string;
  scheduled_at?: string;
  session_type?: string;
  livekit_room_id?: string | null;
  follow_up_notes?: string | null;
  rejected_reason?: string | null;
  seeker?: { full_name?: string; email?: string } | null;
  swamiji?: { full_name?: string; email?: string } | null;
}

export function SessionMonitoring({ organizationId }: SessionMonitoringProps) {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedSession, setSelectedSession] = useState<SessionData | null>(null);
  const [editingSession, setEditingSession] = useState<SessionData | null>(null);
  const [notes, setNotes] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['organization-sessions', organizationId, statusFilter],
    queryFn: async () => {
      // Get all profiles in the organization
      const { data: orgProfiles } = await supabase
        .from('profiles')
        .select('*')
        .eq('organization_id', organizationId);

      const orgUserIds = orgProfiles?.map(p => p.user_id) || [];

      if (orgUserIds.length === 0) return [];

      // Fetch private sessions
      const { data: privateSessions } = await supabase
        .from('private_sessions')
        .select('*')
        .or(`seeker_id.in.(${orgUserIds.join(',')}),swami_id.in.(${orgUserIds.join(',')})`)
        .order('created_at', { ascending: false });

      // Fetch events for the organization
      const { data: events } = await supabase
        .from('events')
        .select('*')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false });

      // Manually join with profiles
      const profilesMap = new Map(orgProfiles.map(p => [p.user_id, p]));
      
      const mappedPrivateSessions = (privateSessions || []).map(session => ({
        ...session,
        seeker: profilesMap.get(session.seeker_id),
        swamiji: profilesMap.get(session.swami_id),
        session_type: '1-1',
        scheduled_at: session.preferred_datetime || session.scheduled_at,
      }));

      const mappedEvents = (events || []).map(event => ({
        ...event,
        seeker: null,
        swamiji: profilesMap.get(event.created_by),
        session_type: event.event_type,
        title: event.title,
        status: event.request_status || event.status,
        scheduled_at: event.start_datetime,
      }));

      let combined = [...mappedPrivateSessions, ...mappedEvents];

      if (statusFilter !== 'all') {
        combined = combined.filter(s => s.status === statusFilter);
      }

      return combined;
    },
    enabled: !!organizationId
  });

  // Update session mutation
  const updateSessionMutation = useMutation({
    mutationFn: async ({ id, data, table }: { id: string; data: any; table: 'private_sessions' | 'events' }) => {
      const { error } = await supabase
        .from(table)
        .update(data)
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organization-sessions'] });
      toast({
        title: "Session Updated",
        description: "The session has been updated successfully",
      });
      setEditingSession(null);
      setNotes('');
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleUpdateStatus = (session: any, newStatus: string) => {
    const table = session.session_type === '1-1' ? 'private_sessions' : 'events';
    const statusField = table === 'private_sessions' ? 'status' : 'request_status';
    updateSessionMutation.mutate({
      id: session.id,
      table,
      data: { [statusField]: newStatus, updated_at: new Date().toISOString() },
    });
  };

  const handleAddNotes = (session: any) => {
    const table = session.session_type === '1-1' ? 'private_sessions' : 'events';
    const field = table === 'private_sessions' ? 'follow_up_notes' : 'description';
    updateSessionMutation.mutate({
      id: session.id,
      table,
      data: { [field]: notes, updated_at: new Date().toISOString() },
    });
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: any; label: string }> = {
      pending: { variant: 'secondary', label: 'Pending' },
      accepted: { variant: 'default', label: 'Accepted' },
      rejected: { variant: 'destructive', label: 'Rejected' },
      completed: { variant: 'outline', label: 'Completed' },
      cancelled: { variant: 'outline', label: 'Cancelled' }
    };
    return variants[status] || { variant: 'outline', label: status };
  };

  if (isLoading) {
    return (
      <div className="w-full flex items-center justify-center p-8">
        <div className="text-lg">Loading sessions...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Video className="h-5 w-5" />
                Session Monitoring
              </CardTitle>
              <CardDescription>
                Track sessions involving your organization members
              </CardDescription>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sessions</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="accepted">Accepted</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {/* Summary Cards */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold">
                  {sessions.filter(s => s.status === 'pending').length}
                </div>
                <p className="text-xs text-muted-foreground">Pending</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold">
                  {sessions.filter(s => s.status === 'accepted').length}
                </div>
                <p className="text-xs text-muted-foreground">Accepted</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold">
                  {sessions.filter(s => s.status === 'completed').length}
                </div>
                <p className="text-xs text-muted-foreground">Completed</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold">{sessions.length}</div>
                <p className="text-xs text-muted-foreground">Total</p>
              </CardContent>
            </Card>
          </div>

          {/* Sessions Table */}
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                      <TableHead>Session</TableHead>
                      <TableHead>Seeker</TableHead>
                      <TableHead>Swamiji</TableHead>
                      <TableHead>Scheduled</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sessions.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                          No sessions found
                        </TableCell>
                      </TableRow>
                    ) : (
                      sessions.map((session) => (
                        <TableRow key={session.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{session.title}</div>
                              <div className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                                <Clock className="h-3 w-3" />
                                {session.session_type}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <User className="h-4 w-4 text-muted-foreground" />
                              <div>
                                <div className="text-sm">{session.seeker?.full_name}</div>
                                <div className="text-xs text-muted-foreground">
                                  {session.seeker?.email}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <User className="h-4 w-4 text-muted-foreground" />
                              <div>
                                <div className="text-sm">{session.swamiji?.full_name}</div>
                                <div className="text-xs text-muted-foreground">
                                  {session.swamiji?.email}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            {session.scheduled_at ? (
                              <div className="flex items-center gap-1 text-sm">
                                <Calendar className="h-3 w-3 text-muted-foreground" />
                                {format(new Date(session.scheduled_at), 'MMM d, yyyy HH:mm')}
                              </div>
                            ) : (
                              <span className="text-sm text-muted-foreground">Not scheduled</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={getStatusBadge(session.status).variant}>
                              {getStatusBadge(session.status).label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button 
                                    size="sm" 
                                    variant="ghost"
                                    onClick={() => setSelectedSession(session)}
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-2xl">
                                  <DialogHeader>
                                    <DialogTitle>Session Details</DialogTitle>
                                    <DialogDescription>
                                      View complete session information
                                    </DialogDescription>
                                  </DialogHeader>
                                  {selectedSession && (
                                    <div className="space-y-4">
                                      <div>
                                        <Label className="text-sm font-semibold">Title</Label>
                                        <p className="text-sm">{selectedSession.title}</p>
                                      </div>
                                      <div>
                                        <Label className="text-sm font-semibold">Description</Label>
                                        <p className="text-sm">{selectedSession.description || 'No description'}</p>
                                      </div>
                                      <div className="grid grid-cols-2 gap-4">
                                        <div>
                                          <Label className="text-sm font-semibold">Seeker</Label>
                                          <p className="text-sm">{selectedSession.seeker?.full_name}</p>
                                          <p className="text-xs text-muted-foreground">{selectedSession.seeker?.email}</p>
                                        </div>
                                        <div>
                                          <Label className="text-sm font-semibold">Swamiji</Label>
                                          <p className="text-sm">{selectedSession.swamiji?.full_name}</p>
                                          <p className="text-xs text-muted-foreground">{selectedSession.swamiji?.email}</p>
                                        </div>
                                      </div>
                                      {selectedSession.follow_up_notes && (
                                        <div>
                                          <Label className="text-sm font-semibold">Follow-up Notes</Label>
                                          <p className="text-sm whitespace-pre-wrap">{selectedSession.follow_up_notes}</p>
                                        </div>
                                      )}
                                      {selectedSession.rejected_reason && (
                                        <div>
                                          <Label className="text-sm font-semibold text-destructive">Rejection Reason</Label>
                                          <p className="text-sm">{selectedSession.rejected_reason}</p>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </DialogContent>
                              </Dialog>

                              {session.status === 'accepted' && (
                                session.livekit_room_id ? (
                                  <Button
                                    size="sm"
                                    variant="default"
                                    onClick={() => navigate(`/session/${session.livekit_room_id}`)}
                                  >
                                    <Video className="h-4 w-4 mr-1" />
                                    Join
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="default"
                                    onClick={async () => {
                                      try {
                                        // Get current user role
                                        const { data: { user } } = await supabase.auth.getUser();
                                        const { data: userRoles } = await supabase
                                          .from('user_roles')
                                          .select('role')
                                          .eq('user_id', user?.id);
                                        
                                        const userDbRole = userRoles?.find(r => ['swamiji', 'facilitator', 'organization_admin', 'seeker'].includes(r.role))?.role || 'organization_admin';
                                        
                                        const { data: roomData, error: roomError } = await supabase.functions.invoke('livekit-token', {
                                          body: {
                                            sessionId: session.id,
                                            userRole: 'host',
                                            participantName: 'Organizer',
                                            metadata: JSON.stringify({
                                              role: userDbRole,
                                              displayRole: 'host'
                                            })
                                          }
                                        });
                                        if (roomError) throw roomError;
                                        
                                        const table = session.session_type === '1-1' ? 'private_sessions' : 'events';
                                        await updateSessionMutation.mutateAsync({
                                          id: session.id,
                                          table,
                                          data: { livekit_room_id: roomData.room }
                                        });
                                        
                                        toast({ title: "Session Started", description: "You can now join the session" });
                                      } catch (error: any) {
                                        toast({ title: "Error", description: error.message, variant: "destructive" });
                                      }
                                    }}
                                  >
                                    <Video className="h-4 w-4 mr-1" />
                                    Start
                                  </Button>
                                )
                              )}

                              {session.status === 'pending' && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleUpdateStatus(session.id, 'accepted')}
                                  >
                                    <CheckCircle className="h-4 w-4 text-green-600" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleUpdateStatus(session.id, 'rejected')}
                                  >
                                    <XCircle className="h-4 w-4 text-red-600" />
                                  </Button>
                                </>
                              )}

                              {(session.status === 'accepted' || session.status === 'completed') && (
                                <Dialog>
                                  <DialogTrigger asChild>
                                    <Button 
                                      size="sm" 
                                      variant="ghost"
                                      onClick={() => {
                                        setEditingSession(session);
                                        const noteValue = session.session_type === '1-1' 
                                          ? (session as any).follow_up_notes 
                                          : session.description;
                                        setNotes(noteValue || '');
                                      }}
                                    >
                                      <FileText className="h-4 w-4" />
                                    </Button>
                                  </DialogTrigger>
                                  <DialogContent>
                                    <DialogHeader>
                                      <DialogTitle>Add Notes</DialogTitle>
                                      <DialogDescription>
                                        Add follow-up notes for this session
                                      </DialogDescription>
                                    </DialogHeader>
                                    <div className="space-y-4">
                                      <div>
                                        <Label htmlFor="notes">Follow-up Notes</Label>
                                        <Textarea
                                          id="notes"
                                          value={notes}
                                          onChange={(e) => setNotes(e.target.value)}
                                          placeholder="Enter session notes, recommendations, or follow-up actions..."
                                          rows={6}
                                        />
                                      </div>
                                    </div>
                                    <DialogFooter>
                                      <Button
                                        onClick={() => editingSession && handleAddNotes(editingSession.id)}
                                        disabled={updateSessionMutation.isPending}
                                      >
                                        {updateSessionMutation.isPending ? 'Saving...' : 'Save Notes'}
                                      </Button>
                                    </DialogFooter>
                                  </DialogContent>
                                </Dialog>
                              )}

                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button 
                                    size="sm" 
                                    variant="ghost"
                                    onClick={() => setEditingSession(session)}
                                  >
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader>
                                    <DialogTitle>Update Session Status</DialogTitle>
                                  </DialogHeader>
                                  <div className="space-y-4">
                                    <div>
                                      <Label>Current Status: {session.status}</Label>
                                      <Select
                                        onValueChange={(value) => {
                                          handleUpdateStatus(session.id, value);
                                          setEditingSession(null);
                                        }}
                                      >
                                        <SelectTrigger className="bg-background mt-2">
                                          <SelectValue placeholder="Select new status" />
                                        </SelectTrigger>
                                        <SelectContent className="bg-background z-50">
                                          <SelectItem value="pending">Pending</SelectItem>
                                          <SelectItem value="accepted">Accepted</SelectItem>
                                          <SelectItem value="completed">Completed</SelectItem>
                                          <SelectItem value="rejected">Rejected</SelectItem>
                                          <SelectItem value="cancelled">Cancelled</SelectItem>
                                        </SelectContent>
                                      </Select>
                                    </div>
                                  </div>
                                </DialogContent>
                              </Dialog>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
