import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/auth/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Copy, Link, Video, Check } from 'lucide-react';

interface CreateInstantSessionProps {
  dialogOpen?: boolean;
  onClose?: () => void;
  onSessionCreated?: (sessionId: string, link: string) => void;
}

export const CreateInstantSession = React.memo(({ dialogOpen: externalDialogOpen, onClose: externalOnClose, onSessionCreated }: CreateInstantSessionProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [internalDialogOpen, setInternalDialogOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [createdSession, setCreatedSession] = useState<{ id: string; link: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Use external dialog state if provided, otherwise use internal state
  const dialogOpen = externalDialogOpen !== undefined ? externalDialogOpen : internalDialogOpen;
  const setDialogOpen = externalOnClose !== undefined 
    ? (open: boolean) => { if (!open) externalOnClose(); } 
    : setInternalDialogOpen;

  const createSessionMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('User not authenticated');

      // Get user's organization
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('user_id', user.id)
        .single();

      const now = new Date();
      const endDateTime = new Date(now.getTime() + durationMinutes * 60 * 1000);

      // Create instant session as an event
      const { data, error } = await supabase
        .from('events')
        .insert({
          title: title || 'Instant Live Session',
          description: description || 'Join this live session',
          start_datetime: now.toISOString(),
          end_datetime: endDateTime.toISOString(),
          event_type: 'live_session',
          is_virtual: true,
          is_private: false,
          registration_required: false,
          status: 'scheduled',
          created_by: user.id,
          organization_id: profile?.organization_id || null,
        })
        .select()
        .single();

      if (error) {
        console.error('[CreateInstantSession] Error creating event:', error);
        throw error;
      }
      
      console.log('[CreateInstantSession] Event created successfully:', data);
      return data;
    },
    onSuccess: (data) => {
      console.log('[CreateInstantSession] onSuccess - data:', data);
      const sessionLink = `${window.location.origin}/join/${data.livekit_room_id || data.id}`;
      const sessionData = { id: data.id, link: sessionLink };
      console.log('[CreateInstantSession] Setting createdSession to:', sessionData);
      
      setCreatedSession(sessionData);
      
      console.log('[CreateInstantSession] After setCreatedSession - NOT invalidating queries yet');
      
      // Don't invalidate queries here - do it on dialog close to avoid remount
      // queryClient.invalidateQueries({ queryKey: ['events'] });
      // queryClient.invalidateQueries({ queryKey: ['instant-sessions'] });
      
      toast({
        title: 'Session Created',
        description: 'Your live session link is ready to share!',
      });
      onSessionCreated?.(data.id, sessionLink);
    },
    onError: (error) => {
      toast({
        title: 'Error',
        description: 'Failed to create session. Please try again.',
        variant: 'destructive',
      });
    },
  });

  const handleCopyLink = async () => {
    if (createdSession?.link) {
      await navigator.clipboard.writeText(createdSession.link);
      setCopied(true);
      toast({
        title: 'Link Copied',
        description: 'Session link copied to clipboard!',
      });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleClose = () => {
    console.log('[CreateInstantSession] handleClose called');
    setDialogOpen(false);
    setCreatedSession(null);
    setTitle('');
    setDescription('');
    setDurationMinutes(60);
    setCopied(false);
    
    // Invalidate queries after closing to avoid remounting issues
    console.log('[CreateInstantSession] Invalidating queries after close');
    queryClient.invalidateQueries({ queryKey: ['events'] });
    queryClient.invalidateQueries({ queryKey: ['instant-sessions'] });
  };

  const handleCreateNew = () => {
    setCreatedSession(null);
    setTitle('');
    setDescription('');
    setCopied(false);
  };

  return (
    <>
      {/* Only render button if using internal state (no external control) */}
      {externalDialogOpen === undefined && (
        <Button size="sm" className="gap-2" onClick={() => {
          console.log('[CreateInstantSession] Opening dialog, current createdSession:', createdSession);
          setCreatedSession(null); // Clear any previous session
          setDialogOpen(true);
        }}>
          <Link className="h-4 w-4" />
          Create Event
        </Button>
      )}
      <Dialog open={dialogOpen} onOpenChange={(open) => {
        console.log('[CreateInstantSession] onOpenChange - open:', open, 'createdSession:', createdSession, 'dialogOpen:', dialogOpen);
        if (!open) {
          // Always allow closing
          handleClose();
        }
      }}>
        <DialogContent className="sm:max-w-md p-0 overflow-hidden">
        <DialogHeader className="bg-primary text-primary-foreground rounded-t-lg px-6 py-4">
          <DialogTitle className="flex items-center gap-2 text-primary-foreground">
            <Video className="h-5 w-5 shrink-0" />
            {createdSession ? 'Session Ready!' : 'Create Instant Session'}
          </DialogTitle>
          {createdSession && (
            <DialogDescription className="text-primary-foreground/80">
              Share this link with participants to join your session.
            </DialogDescription>
          )}
        </DialogHeader>

        {(() => {
          console.log('[CreateInstantSession] Rendering dialog content, createdSession:', createdSession);
          return createdSession ? (
          <div className="space-y-4 px-6 py-4">
            <Card className="bg-muted/50">
              <CardContent className="p-4">
                <Label className="text-xs text-muted-foreground">Session Link</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Input
                    value={createdSession.link}
                    readOnly
                    className="font-mono text-sm"
                  />
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={handleCopyLink}
                    className="shrink-0"
                  >
                    {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleCreateNew}
                className="flex-1"
              >
                Create Another
              </Button>
              <Button
                onClick={() => window.open(`/session/${createdSession.id}`, '_blank')}
                className="flex-1"
              >
                Join Session
              </Button>
              <Button
                variant="ghost"
                onClick={() => handleClose()}
                className="flex-1"
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 px-6 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Session Title</Label>
              <Input
                id="title"
                placeholder="Enter session title (optional)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Brief description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="duration">Duration (minutes)</Label>
              <Input
                id="duration"
                type="number"
                min={15}
                max={480}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(parseInt(e.target.value) || 60)}
              />
            </div>

            <Button
              onClick={() => createSessionMutation.mutate()}
              disabled={createSessionMutation.isPending}
              className="w-full"
            >
              {createSessionMutation.isPending ? 'Creating...' : 'Create & Get Link'}
            </Button>
          </div>
        );
        })()}
      </DialogContent>
    </Dialog>
    </>
  );
});
