import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Clock, User, Calendar, CheckCircle, XCircle, Pencil, Trash2, Video } from 'lucide-react';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

interface SessionRequestsListProps {
  userRole: 'seeker' | 'swamiji';
}

// Session request edit type
interface EditableRequest {
  id: string;
  title?: string;
  description?: string | null;
  preferred_datetime?: string | null;
}

export function SessionRequestsList({ userRole }: SessionRequestsListProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [editingRequest, setEditingRequest] = useState<EditableRequest | null>(null);
  const [deletingRequestId, setDeletingRequestId] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState({
    title: '',
    description: '',
    preferred_datetime: '',
  });

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['session-requests', userRole],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const column = userRole === 'seeker' ? 'seeker_id' : 'swami_id';
      
      // Fetch sessions from private_sessions table (1-on-1 consultations)
      const { data: sessionRequests, error: requestsError } = await supabase
        .from('private_sessions')
        .select('*')
        .eq(column, user.id)
        .order('created_at', { ascending: false });

      if (requestsError) throw requestsError;
      
      if (!sessionRequests || sessionRequests.length === 0) {
        return [];
      }

      // Get all unique user IDs, filtering out nulls
      const seekerIds = [...new Set(sessionRequests.map(r => r.seeker_id).filter(Boolean))];
      const swamijiIds = [...new Set(sessionRequests.map(r => r.swami_id).filter(Boolean))];
      const allUserIds = [...new Set([...seekerIds, ...swamijiIds])];

      // Only fetch profiles if there are user IDs
      if (allUserIds.length === 0) {
        return sessionRequests;
      }

      // Fetch all profiles in one query
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, full_name, email')
        .in('user_id', allUserIds);

      if (profilesError) throw profilesError;

      // Create a map for quick lookup
      const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);

      // Combine the data
      return sessionRequests.map(request => ({
        ...request,
        seeker: profileMap.get(request.seeker_id),
        swamiji: profileMap.get(request.swami_id),
      }));
    }
  });

  // Real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel('session-requests-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'private_sessions'
        },
        (payload) => {
          console.log('Session request change:', payload);
          queryClient.invalidateQueries({ queryKey: ['session-requests', userRole] });
          
          if (payload.eventType === 'INSERT' && userRole === 'swamiji') {
            toast({
              title: "New Session Request",
              description: "You have received a new session request",
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient, userRole, toast]);

  const handleAccept = async (requestId: string) => {
    try {
      // Generate LiveKit room ID if not already present
      const roomId = `private-session-${requestId}`;
      
      // Fix for TC-E007 & TC-E015: Optimistic locking - only update if still pending
      const { data, error } = await supabase
        .from('private_sessions')
        .update({
          status: 'accepted',
          accepted_at: new Date().toISOString(),
          livekit_room_id: roomId,
        })
        .eq('id', requestId)
        .eq('status', 'pending') // Only update if status is still pending
        .select();

      if (error) throw error;
      
      if (!data || data.length === 0) {
        throw new Error('Request already processed or not found');
      }

      // Manually refetch to get the updated data immediately
      await queryClient.invalidateQueries({ queryKey: ['session-requests', userRole] });

      toast({
        title: "Request Accepted",
        description: "Session has been scheduled",
      });
      
      // Navigate to the session
      setTimeout(() => navigate(`/session/${roomId}`), 500);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleReject = async (requestId: string) => {
    try {
      const { error } = await supabase
        .from('private_sessions')
        .update({
          status: 'rejected',
        })
        .eq('id', requestId);

      if (error) throw error;

      toast({
        title: "Request Rejected",
        description: "The session request has been declined",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  // Edit mutation
  const editMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const { error } = await supabase
        .from('private_sessions')
        .update(data)
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['session-requests'] });
      toast({
        title: "Request Updated",
        description: "Your session request has been updated",
      });
      setEditingRequest(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      // Get request details before deletion for notification
      const request = requests.find(r => r.id === id);
      
      const { error } = await supabase
        .from('private_sessions')
        .delete()
        .eq('id', id);
      
      if (error) throw error;

      // Send cancellation notifications
      if (request && userRole === 'seeker') {
        const { data: { user } } = await supabase.auth.getUser();
        const { data: seekerProfile } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('user_id', user?.id || '')
          .single();

        await supabase.functions.invoke('notify-session-cancelled', {
          body: {
            seekerId: request.seeker_id,
            swamijiId: request.swami_id,
            title: request.title,
            seekerName: seekerProfile?.full_name || 'A devotee',
          },
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['session-requests'] });
      toast({
        title: "Request Cancelled",
        description: "Your session request has been cancelled and the swamiji has been notified",
      });
      setDeletingRequestId(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleEdit = (request: any) => {
    setEditingRequest(request);
    setEditFormData({
      title: request.title,
      description: request.description || '',
      preferred_datetime: request.preferred_datetime || '',
    });
  };

  const handleSaveEdit = () => {
    if (!editingRequest) return;
    
    editMutation.mutate({
      id: editingRequest.id,
      data: {
        title: editFormData.title,
        description: editFormData.description,
        preferred_datetime: editFormData.preferred_datetime || null,
      },
    });
  };

  const handleDelete = (requestId: string) => {
    deleteMutation.mutate(requestId);
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, any> = {
      pending: { variant: 'secondary', label: 'Pending' },
      accepted: { variant: 'default', label: 'Accepted' },
      rejected: { variant: 'destructive', label: 'Rejected' },
      completed: { variant: 'outline', label: 'Completed' },
      cancelled: { variant: 'outline', label: 'Cancelled' },
    };

    const config = variants[status] || variants.pending;
    return <Badge variant={config.variant as any}>{config.label}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="w-full flex items-center justify-center py-8">
        <div className="text-lg">Loading requests...</div>
      </div>
    );
  }

  if (requests.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          No session requests yet
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {requests.map((request: any) => (
        <Card key={request.id}>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-lg">{request.title}</CardTitle>
                <CardDescription>
                  {userRole === 'seeker' ? (
                    <span className="flex items-center gap-2 mt-1">
                      <User className="h-4 w-4" />
                      Swamiji: {request.swamiji?.full_name}
                    </span>
                  ) : (
                    <span className="flex items-center gap-2 mt-1">
                      <User className="h-4 w-4" />
                      Seeker: {request.seeker?.full_name}
                    </span>
                  )}
                </CardDescription>
              </div>
              {getStatusBadge(request.status)}
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {request.description && (
                <p className="text-sm text-muted-foreground">{request.description}</p>
              )}
              
              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                {request.preferred_datetime && (
                  <span className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    {format(new Date(request.preferred_datetime), 'PPp')}
                  </span>
                )}
                
                {request.duration_minutes && (
                  <span className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {request.duration_minutes} minutes
                  </span>
                )}
                
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  Requested {format(new Date(request.created_at), 'PP')}
                </span>
              </div>

              {userRole === 'swamiji' && request.status === 'pending' && (
                <div className="flex gap-2 mt-4">
                  <Button
                    size="sm"
                    onClick={() => handleAccept(request.id)}
                    className="flex items-center gap-1"
                  >
                    <CheckCircle className="h-4 w-4" />
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleReject(request.id)}
                    className="flex items-center gap-1"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject
                  </Button>
                </div>
              )}

              {request.status === 'accepted' && (
                <div className="mt-4">
                  {request.livekit_room_id ? (
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => navigate(`/session/${request.livekit_room_id}`)}
                      className="flex items-center gap-2"
                    >
                      <Video className="h-4 w-4" />
                      Join Session
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => handleAccept(request.id)}
                      className="flex items-center gap-2"
                    >
                      <Video className="h-4 w-4" />
                      Start Session
                    </Button>
                  )}
                </div>
              )}

              {userRole === 'seeker' && request.status === 'pending' && (
                <div className="flex gap-2 mt-4">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleEdit(request)}
                    className="flex items-center gap-1"
                  >
                    <Pencil className="h-4 w-4" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setDeletingRequestId(request.id)}
                    className="flex items-center gap-1 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </Button>
                </div>
              )}

              {userRole === 'seeker' && request.status === 'accepted' && (
                <div className="mt-4">
                  {request.livekit_room_id ? (
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => navigate(`/session/${request.livekit_room_id}`)}
                      className="flex items-center gap-2 w-full"
                    >
                      <Video className="h-4 w-4" />
                      Join Session
                    </Button>
                  ) : (
                    <p className="text-sm text-muted-foreground">Waiting for swamiji to start the session...</p>
                  )}
                </div>
              )}

              {userRole === 'seeker' && request.status !== 'pending' && request.status !== 'accepted' && (
                <div className="mt-4">
                  <p className="text-sm text-muted-foreground capitalize">Status: {request.status}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ))}

      {/* Edit Dialog */}
      <Dialog open={!!editingRequest} onOpenChange={() => setEditingRequest(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Session Request</DialogTitle>
            <DialogDescription>
              Update your session request details
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-title">Session Title *</Label>
              <Input
                id="edit-title"
                value={editFormData.title}
                onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                placeholder="What would you like to discuss?"
              />
            </div>
            <div>
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={editFormData.description}
                onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                placeholder="Provide more details..."
                rows={4}
              />
            </div>
            <div>
              <Label htmlFor="edit-datetime">Preferred Date & Time (Optional)</Label>
              <Input
                id="edit-datetime"
                type="datetime-local"
                value={editFormData.preferred_datetime}
                onChange={(e) => setEditFormData({ ...editFormData, preferred_datetime: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingRequest(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} disabled={editMutation.isPending || !editFormData.title}>
              {editMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingRequestId} onOpenChange={() => setDeletingRequestId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Session Request</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this session request? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingRequestId && handleDelete(deletingRequestId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
