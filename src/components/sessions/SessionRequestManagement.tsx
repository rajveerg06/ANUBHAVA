import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { CheckCircle, XCircle, Video, Edit, Calendar, User } from 'lucide-react';
import { format } from 'date-fns';
import { formatLocalTime } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function SessionRequestManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [editingRequest, setEditingRequest] = useState<Record<string, unknown> | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Fetch session requests for the organization
  const { data: sessionRequests = [], isLoading } = useQuery({
    queryKey: ['org-session-requests'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Get user's organization
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('user_id', user.id)
        .single();

      if (!profile?.organization_id) {
        console.log('No organization_id found for user');
        return [];
      }

      console.log('User organization_id:', profile.organization_id);

      // Get all swamijis in the organization
      const { data: orgSwamijis, error: orgError } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('organization_id', profile.organization_id);

      console.log('Organization profiles:', orgSwamijis);
      if (orgError) console.error('Error fetching org profiles:', orgError);

      if (!orgSwamijis || orgSwamijis.length === 0) {
        console.log('No profiles found in organization');
        return [];
      }

      const swamijiIds = orgSwamijis.map(s => s.user_id);
      console.log('Swamiji IDs:', swamijiIds);

      // Get session requests for these swamijis
      const { data: requests, error } = await supabase
        .from('private_sessions')
        .select(`
          *,
          seeker:profiles!private_sessions_seeker_id_fkey(full_name, email),
          swamiji:profiles!private_sessions_swami_id_fkey(full_name, email)
        `)
        .in('swami_id', swamijiIds)
        .order('created_at', { ascending: false });

      console.log('Session requests query result:', requests);
      if (error) {
        console.error('Error fetching session requests:', error);
        throw error;
      }
      return requests || [];
    },
  });

  // Realtime subscription for session status updates
  React.useEffect(() => {
    const channel = supabase
      .channel('session-status-changes')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'private_sessions'
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['org-session-requests'] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  // Approve request mutation
  const approveMutation = useMutation({
    mutationFn: async (requestId: string) => {
      // Fix for TC-E007 & TC-E015: Optimistic locking - only update if still pending
      const { data, error } = await supabase
        .from('private_sessions')
        .update({ 
          status: 'accepted',
          accepted_at: new Date().toISOString(),
        })
        .eq('id', requestId)
        .eq('status', 'pending') // Only update if status is still pending
        .select();

      if (error) throw error;
      
      if (!data || data.length === 0) {
        throw new Error('Request already processed or not found');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-session-requests'] });
      toast({
        title: "Session Approved",
        description: "The session request has been approved",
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

  // Reject request mutation
  const rejectMutation = useMutation({
    mutationFn: async ({ requestId, reason }: { requestId: string; reason: string }) => {
      const { error } = await supabase
        .from('private_sessions')
        .update({ 
          status: 'rejected',
          rejected_reason: reason,
        })
        .eq('id', requestId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-session-requests'] });
      setRejectionReason('');
      toast({
        title: "Session Rejected",
        description: "The session request has been rejected",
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

  // Update request mutation
  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      const { error } = await supabase
        .from('private_sessions')
        .update({
          status: data.status,
          preferred_datetime: data.preferred_datetime,
        })
        .eq('id', data.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-session-requests'] });
      setEditingRequest(null);
      toast({
        title: "Session Updated",
        description: "The session request has been updated",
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

  const getStatusBadge = (status: string) => {
    const variants: Record<string, any> = {
      pending: { variant: 'secondary', label: 'Pending' },
      accepted: { variant: 'default', label: 'Accepted' },
      rejected: { variant: 'destructive', label: 'Rejected' },
      completed: { variant: 'outline', label: 'Completed' },
    };
    const config = variants[status] || variants.pending;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="w-full flex items-center justify-center py-8">
        <div className="text-lg">Loading session requests...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Session Requests</h2>
        <Badge variant="secondary">{sessionRequests.length} Total</Badge>
      </div>

      {sessionRequests.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No session requests found
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {sessionRequests.map((request: any) => (
            <Card key={request.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">{request.title}</CardTitle>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <User className="h-4 w-4" />
                      <span>{request.seeker?.full_name} → {request.swamiji?.full_name}</span>
                    </div>
                  </div>
                  {getStatusBadge(request.status)}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-sm text-muted-foreground">
                  {request.description}
                </div>

                {request.preferred_datetime && (
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4" />
                    <span>Preferred: {formatLocalTime(request.preferred_datetime, {
                      year: 'numeric', 
                      month: 'long', 
                      day: 'numeric', 
                      hour: 'numeric', 
                      minute: '2-digit',
                      hour12: true 
                    })}</span>
                  </div>
                )}

                {request.rejected_reason && (
                  <div className="text-sm text-destructive">
                    Rejection reason: {request.rejected_reason}
                  </div>
                )}

                {request.status === 'pending' && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => approveMutation.mutate(request.id)}
                      disabled={approveMutation.isPending}
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Approve
                    </Button>
                    
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button size="sm" variant="destructive">
                          <XCircle className="h-4 w-4 mr-2" />
                          Reject
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Reject Session Request</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label htmlFor="reason">Reason for rejection</Label>
                            <Textarea
                              id="reason"
                              value={rejectionReason}
                              onChange={(e) => setRejectionReason(e.target.value)}
                              placeholder="Explain why this request is being rejected..."
                              rows={3}
                            />
                          </div>
                          <Button
                            onClick={() => rejectMutation.mutate({ requestId: request.id, reason: rejectionReason })}
                            disabled={!rejectionReason || rejectMutation.isPending}
                            className="w-full"
                          >
                            Confirm Rejection
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>

                    <Dialog>
                      <DialogTrigger asChild>
                        <Button size="sm" variant="outline">
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Edit Session Request</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label>Status</Label>
                            <Select
                              value={editingRequest?.status || request.status}
                              onValueChange={(value) => setEditingRequest({ ...request, status: value })}
                            >
                              <SelectTrigger className="bg-background">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="bg-background z-50">
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="accepted">Accepted</SelectItem>
                                <SelectItem value="rejected">Rejected</SelectItem>
                                <SelectItem value="completed">Completed</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <Button
                            onClick={() => updateMutation.mutate(editingRequest || request)}
                            disabled={updateMutation.isPending}
                            className="w-full"
                          >
                            Save Changes
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                )}

                {request.status === 'accepted' && (
                  <Button 
                    size="sm" 
                    variant="default"
                    onClick={() => navigate(`/session/${request.id}`)}
                  >
                    <Video className="h-4 w-4 mr-2" />
                    Join Session
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
