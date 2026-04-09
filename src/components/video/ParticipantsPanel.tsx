import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParticipants, useLocalParticipant, useMaybeRoomContext } from '@livekit/components-react';
import { Mic, MicOff, Video, VideoOff, Hand, X, Eye, EyeOff, CheckCircle, MapPin, RotateCw } from 'lucide-react';
import { usePinnedParticipant } from '@/contexts/PinnedParticipantContext';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuth } from '@/components/auth/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { useHandRaiseContext } from '@/contexts/HandRaiseContext';
import { getRoleIcon } from '@/lib/constants/roleDisplayNames';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { Participant } from 'livekit-client';

interface ParticipantsPanelProps {
  isOpen: boolean;
  sessionId: string;
  onClose?: () => void;
}

export function ParticipantsPanel({ isOpen, sessionId, onClose }: ParticipantsPanelProps) {
  const participants = useParticipants();
  const { localParticipant } = useLocalParticipant();
  const room = useMaybeRoomContext();
  const { user } = useAuth();
  const { toast } = useToast();
  const [canControlParticipants, setCanControlParticipants] = useState(false);
  const [showParticipantNames, setShowParticipantNames] = useState(true);
  const [showAllGroups, setShowAllGroups] = useState(true);
  const [allowedParticipants, setAllowedParticipants] = useState<Set<string>>(new Set());
  const [adminMutedParticipants, setAdminMutedParticipants] = useState<Set<string>>(new Set());
  const [adminEnabledSpeakers, setAdminEnabledSpeakers] = useState<Set<string>>(new Set());
  const [adminEnabledVideos, setAdminEnabledVideos] = useState<Set<string>>(new Set());
  const [adminDisabledVideos, setAdminDisabledVideos] = useState<Set<string>>(new Set());
  const { handRaisedParticipants, grantPermissions, lowerHand, getDataChannelReadyPromise, publishToChannel } = useHandRaiseContext();

  // Resilient publishData wrapper - uses context's singleton promise + publishToChannel
  const resilientPublishData = useCallback(async (payload: Uint8Array, context: string) => {
    await getDataChannelReadyPromise();
    await publishToChannel(context, payload);
  }, [getDataChannelReadyPromise, publishToChannel]);

  // Log room state changes
  useEffect(() => {
    if (room) {
      console.log('[ParticipantsPanel] Room state:', { 
        state: room.state, 
        name: room.name, 
        participantCount: participants.length,
        sessionId 
      });
    }
  }, [room?.state, participants.length, sessionId]);

  // Reset showAllGroups when panel opens
  useEffect(() => {
    if (isOpen) {
      setShowAllGroups(true);
    }
  }, [isOpen]);

  // Hand raise updates now handled by centralized HandRaiseStore

  useEffect(() => {
    const fetchUserPermissions = async () => {
      if (!user) {
        console.log('[ParticipantsPanel] No user, skipping permission check');
        return;
      }
      
      console.log('[ParticipantsPanel] Fetching permissions for user:', { userId: user.id, sessionId });
      
      try {
        // Fetch user roles
        const { data: roles, error: rolesError } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id);
        
        if (rolesError) {
          console.error('[ParticipantsPanel] Error fetching roles:', rolesError);
          throw rolesError;
        }
        
        console.log('[ParticipantsPanel] User roles:', roles?.map(r => r.role));
        
        const hasAdminRole = roles?.some(r => 
          r.role === 'swamiji' || 
          r.role === 'organization_admin' || 
          r.role === 'facilitator'
        );
        
        // Check if user is the session host - could be in private_sessions or events
        let isHost = false;
        
        console.log('[ParticipantsPanel] Checking host status for sessionId:', sessionId);
        
        // First check private_sessions by livekit_room_id
        const { data: privateSession, error: privateError } = await supabase
          .from('private_sessions')
          .select('swami_id')
          .eq('livekit_room_id', sessionId)
          .maybeSingle();
        
        if (privateError) {
          console.warn('[ParticipantsPanel] Error checking private_sessions:', privateError);
        }
        
        if (privateSession) {
          isHost = privateSession.swami_id === user.id;
          console.log('[ParticipantsPanel] Found private session, isHost:', isHost);
        } else {
          // If not found in private_sessions, check events by livekit_room_id
          const { data: event, error: eventError } = await supabase
            .from('events')
            .select('created_by')
            .eq('livekit_room_id', sessionId)
            .maybeSingle();
          
          if (eventError) {
            console.warn('[ParticipantsPanel] Error checking events by room_id:', eventError);
          }
          
          if (event) {
            isHost = event.created_by === user.id;
            console.log('[ParticipantsPanel] Found event by room_id, isHost:', isHost);
          } else {
            // Fallback: check events by id in case it's a direct event ID
            const { data: eventById, error: eventByIdError } = await supabase
              .from('events')
              .select('created_by')
              .eq('id', sessionId)
              .maybeSingle();
            
            if (eventByIdError) {
              console.warn('[ParticipantsPanel] Error checking events by id:', eventByIdError);
            }
            
            isHost = eventById?.created_by === user.id;
            if (eventById) {
              console.log('[ParticipantsPanel] Found event by id, isHost:', isHost);
            } else {
              console.warn('[ParticipantsPanel] Session not found in private_sessions or events');
            }
          }
        }
        
        const canControl = hasAdminRole || isHost;
        console.log('[ParticipantsPanel] Permission check result:', { hasAdminRole, isHost, canControl });
        setCanControlParticipants(canControl);
      } catch (error) {
        console.error('[ParticipantsPanel] Error fetching user permissions:', error);
        setCanControlParticipants(false);
      }
    };
    
    fetchUserPermissions();
  }, [user, sessionId]);

  const handleHideGroupsAndClose = () => {
    setShowAllGroups(false);
  };

  const handleMuteParticipant = async (participant: Participant) => {
    if (!room || !localParticipant) return;
    
    try {
      // Check if participant has hand raised but not allowed yet
      const hasHandRaised = handRaisedParticipants.has(participant.identity);
      const isAllowed = allowedParticipants.has(participant.identity);
      const isCurrentlyMuted = adminMutedParticipants.has(participant.identity);
      
      // If hand raised but not allowed, send enable mic instead
      if (hasHandRaised && !isAllowed) {
        console.log('[ParticipantsPanel] Enabling mic for:', participant.identity, participant.name);
        const encoder = new TextEncoder();
        const messageData = {
          type: 'enable_devotee_mic',
          targetIdentity: participant.identity,
          enableMic: true,
          timestamp: Date.now(),
        };
        const data = encoder.encode(JSON.stringify(messageData));
        
        await resilientPublishData(data, 'enable_devotee_mic');
        
        // Add to allowed list
        setAllowedParticipants(prev => new Set([...prev, participant.identity]));
        // Remove from muted if they were muted
        setAdminMutedParticipants(prev => {
          const updated = new Set(prev);
          updated.delete(participant.identity);
          return updated;
        });
        
        // AUTOMATICALLY lower the participant's hand when granting permission
        await handleLowerParticipantHand(participant);
        
        toast({
          title: "🎤 Speaking Enabled",
          description: `${participant.name || participant.identity}'s microphone is now enabled`,
        });
        return;
      }
      
      // If allowed, send mute/unmute request
      const encoder = new TextEncoder();
      const data = encoder.encode(JSON.stringify({
        type: 'admin_mute_participant',
        targetIdentity: participant.identity,
        mute: !isCurrentlyMuted,
      }));
      
      await resilientPublishData(data, 'admin_mute_participant');
      
      // Update muted state
      if (!isCurrentlyMuted) {
        setAdminMutedParticipants(prev => new Set([...prev, participant.identity]));
      } else {
        setAdminMutedParticipants(prev => {
          const updated = new Set(prev);
          updated.delete(participant.identity);
          return updated;
        });
      }
      
      toast({
        title: !isCurrentlyMuted ? "Muted" : "Unmuted",
        description: !isCurrentlyMuted 
          ? `${participant.name || participant.identity} has been muted`
          : `${participant.name || participant.identity} can now speak`,
      });
    } catch (error) {
      console.error('Error controlling participant:', error);
      toast({
        title: "Error",
        description: "Failed to control participant",
        variant: "destructive",
      });
    }
  };

  /**
   * Lower a participant's hand (host only)
   * Called when:
   * 1. Host manually clicks to lower hand
   * 2. Host grants mic/video permission (auto-lower)
   */
  const handleLowerParticipantHand = async (participant: Participant) => {
    console.log('[ParticipantsPanel] handleLowerParticipantHand called for:', {
      participantIdentity: participant.identity,
      participantName: participant.name
    });
    
    try {
      // Use store to lower hand - handles broadcast and state update
      await lowerHand(participant.identity);
      
      console.log('[ParticipantsPanel] Hand lowered via store for:', participant.identity);
      
      toast({
        title: "✋ Hand Lowered",
        description: `${participant.name || participant.identity}'s hand has been removed from queue`,
        duration: 3000,
      });
    } catch (error) {
      console.error('Error lowering participant hand:', error);
      toast({
        title: "Error",
        description: "Failed to lower hand",
        variant: "destructive",
      });
    }
  };

  const handleDisableVideo = async (participant: Participant) => {
    if (!room || !localParticipant) return;
    
    try {
      const encoder = new TextEncoder();
      // Only send disable request if video is currently enabled
      // If disabled, don't send request (admin can't force enable)
      if (participant.isCameraEnabled) {
        const data = encoder.encode(JSON.stringify({
          type: 'video_disable_request',
          targetIdentity: participant.identity,
        }));
        
        await resilientPublishData(data, 'video_disable_request');
        
        toast({
          title: "Video Disable Request Sent",
          description: `Requested ${participant.name || participant.identity} to disable video`,
        });
      }
    } catch (error) {
      console.error('Error disabling video:', error);
      toast({
        title: "Error",
        description: "Failed to send video disable request",
        variant: "destructive",
      });
    }
  };

  const handleKickParticipant = async (participant: Participant) => {
    if (!room || !localParticipant) return;
    
    try {
      const { error } = await supabase.functions.invoke('livekit-kick-participant', {
        body: {
          roomName: room.name,
          participantIdentity: participant.identity,
        }
      });
      
      if (error) {
        throw error;
      }
      
      toast({
        title: "Participant Removed",
        description: `${participant.name || participant.identity} has been removed from the session`,
      });
    } catch (error) {
      console.error('Error kicking participant:', error);
      toast({
        title: "Error",
        description: "Failed to remove participant",
        variant: "destructive",
      });
    }
  };

  const handleAllowSpeaker = async (participant: Participant) => {
    if (!room || !localParticipant) {
      console.warn('[ParticipantsPanel] Cannot allow speaker: room or localParticipant not available');
      return;
    }
    
    console.log('[ParticipantsPanel] handleAllowSpeaker called for:', { 
      identity: participant.identity, 
      name: participant.name,
      roomState: room.state 
    });
    
    // Check if room is still connected before publishing data
    if (room.state !== 'connected') {
      console.warn('[ParticipantsPanel] Cannot publish data: Room not connected', room.state);
      toast({
        title: "Connection Issue",
        description: "Cannot grant permission while reconnecting. Please try again.",
        variant: "destructive",
      });
      return;
    }
    
    // Fix for TC-E008: Check if participant still exists in room before granting permission
    const targetParticipant = Array.from(room.remoteParticipants.values())
      .find(p => p.identity === participant.identity);
    
    if (!targetParticipant) {
      console.warn('[ParticipantsPanel] Participant no longer in room:', participant.identity);
      toast({
        title: "Participant Left",
        description: `${participant.name || participant.identity} has left the session`,
        variant: "destructive",
      });
      return;
    }
    
    try {
      // Send enable mic request via data channel - directly enable mic without asking for permission
      const encoder = new TextEncoder();
      const messageData = {
        type: 'enable_devotee_mic',
        targetIdentity: participant.identity,
        enableMic: true,
        timestamp: Date.now(),
      };
      const data = encoder.encode(JSON.stringify(messageData));
      
      console.log('[ParticipantsPanel] Publishing enable_devotee_mic:', messageData);
      await resilientPublishData(data, 'enable_devotee_mic (allowSpeaker)');
      console.log('[ParticipantsPanel] Successfully published enable_devotee_mic');
      
      // Add to allowed list
      setAllowedParticipants(prev => new Set([...prev, participant.identity]));
      // Remove from muted if they were muted
      setAdminMutedParticipants(prev => {
        const updated = new Set(prev);
        updated.delete(participant.identity);
        return updated;
      });
      
      toast({
        title: "🎤 Speaking Enabled",
        description: `${participant.name || participant.identity}'s microphone is now enabled`,
      });
    } catch (error) {
      console.error('[ParticipantsPanel] Error allowing speaker:', error, {
        identity: participant.identity,
        roomState: room?.state
      });
      toast({
        title: "Error",
        description: "Failed to grant permission",
        variant: "destructive",
      });
    }
  };

  // Direct speaker toggle for admin - enables mic immediately without request
  const handleToggleSpeaker = async (participant: Participant, enable: boolean) => {
    if (!room || !localParticipant) {
      console.warn('[ParticipantsPanel] Cannot toggle speaker: room or localParticipant not available');
      return;
    }
    
    console.log('[ParticipantsPanel] handleToggleSpeaker called:', { 
      identity: participant.identity, 
      enable, 
      roomState: room.state 
    });
    
    // Check if room is still connected before publishing data
    if (room.state !== 'connected') {
      console.warn('[ParticipantsPanel] Cannot publish data: Room not connected', room.state);
      toast({
        title: "Connection Issue",
        description: "Cannot toggle permissions while reconnecting. Please try again.",
        variant: "destructive",
      });
      return;
    }
    
    try {
      const encoder = new TextEncoder();
      
      if (enable) {
        console.log('[ParticipantsPanel] GRANTING permissions to:', participant.identity);
        
        // Send enable mic request - matches what participant is listening for
        const data = encoder.encode(JSON.stringify({
          type: 'enable_devotee_mic',
          targetIdentity: participant.identity,
          enableMic: true,
          timestamp: Date.now(),
        }));
        
        console.log('[ParticipantsPanel] Publishing enable_devotee_mic message');
        await resilientPublishData(data, 'enable_devotee_mic (toggleSpeaker)');
        
        // Also enable camera at the same time
        const videoData = encoder.encode(JSON.stringify({
          type: 'enable_devotee_video',
          targetIdentity: participant.identity,
          enableVideo: true,
          timestamp: Date.now(),
        }));
        
        console.log('[ParticipantsPanel] Publishing enable_devotee_video message');
        await resilientPublishData(videoData, 'enable_devotee_video (toggleSpeaker)');
        
        // Auto-lower hand via centralized store
        const hasHandRaised = handRaisedParticipants.has(participant.identity);
        if (hasHandRaised) {
          console.log('[ParticipantsPanel] Auto-lowering hand via store for:', participant.identity);
          await grantPermissions(participant.identity, {
            mic: true,
            video: true,
            lowerHand: true,
          });
        }
        
        toast({
          title: "🎤 Audio & Video Enabled",
          description: `${participant.name || participant.identity} can now use audio and video`,
        });
      } else {
        // Revoke permission - send mute and disable video commands
        const muteData = encoder.encode(JSON.stringify({
          type: 'admin_mute_participant',
          targetIdentity: participant.identity,
          mute: true,
          timestamp: Date.now(),
        }));
        
        const videoDisableData = encoder.encode(JSON.stringify({
          type: 'admin_video_toggle',
          targetIdentity: participant.identity,
          disable: true,
          timestamp: Date.now(),
        }));
        
        await resilientPublishData(muteData, 'admin_mute_participant (revoke)');
        await resilientPublishData(videoDisableData, 'admin_video_toggle (revoke)');
        
        toast({
          title: "🔕 Audio & Video Disabled",
          description: `${participant.name || participant.identity} audio and video permissions revoked`,
        });
      }
    } catch (error) {
      console.error('Error toggling speaker:', error);
      toast({
        title: "Error",
        description: "Failed to toggle audio/video permissions",
        variant: "destructive",
      });
    }
  };

  // Enable camera permission for devotees/seekers
  const handleEnableCamera = async (participant: Participant) => {
    if (!room || !localParticipant) {
      console.warn('[ParticipantsPanel] Cannot enable camera: room or localParticipant not available');
      return;
    }
    
    console.log('[ParticipantsPanel] handleEnableCamera called for:', { 
      identity: participant.identity, 
      name: participant.name,
      roomState: room.state 
    });
    
    // Check if room is still connected before publishing data
    if (room.state !== 'connected') {
      console.warn('[ParticipantsPanel] Cannot publish data: Room not connected', room.state);
      toast({
        title: "Connection Issue",
        description: "Cannot grant camera permission while reconnecting. Please try again.",
        variant: "destructive",
      });
      return;
    }
    
    // Fix for TC-E008: Check if participant still exists in room
    const targetParticipant = Array.from(room.remoteParticipants.values())
      .find(p => p.identity === participant.identity);
    
    if (!targetParticipant) {
      console.warn('[ParticipantsPanel] Participant no longer in room:', participant.identity);
      toast({
        title: "Participant Left",
        description: `${participant.name || participant.identity} has left the session`,
        variant: "destructive",
      });
      return;
    }
    
    try {
      // Send enable camera request via data channel - directly enable camera without asking for permission
      const encoder = new TextEncoder();
      const messageData = {
        type: 'enable_devotee_video',
        targetIdentity: participant.identity,
        enableVideo: true,
        timestamp: Date.now(),
      };
      const data = encoder.encode(JSON.stringify(messageData));
      
      console.log('[ParticipantsPanel] Publishing enable_devotee_video:', messageData);
      await resilientPublishData(data, 'enable_devotee_video');
      console.log('[ParticipantsPanel] Successfully published enable_devotee_video');
      
      toast({
        title: "📹 Camera Enabled",
        description: `${participant.name || participant.identity}'s camera is now enabled`,
      });
    } catch (error) {
      console.error('[ParticipantsPanel] Error enabling camera:', error, {
        identity: participant.identity,
        roomState: room?.state
      });
      toast({
        title: "Error",
        description: "Failed to grant camera permission",
        variant: "destructive",
      });
    }
  };

  // Direct camera toggle for admin - enables/disables camera immediately
  const handleToggleCamera = async (participant: Participant, disable: boolean) => {
    if (!room || !localParticipant) {
      console.warn('[ParticipantsPanel] Cannot toggle camera: room or localParticipant not available');
      return;
    }
    
    console.log('[ParticipantsPanel] handleToggleCamera called:', { 
      identity: participant.identity, 
      disable, 
      roomState: room.state 
    });
    
    // Check if room is still connected before publishing data
    if (room.state !== 'connected') {
      console.warn('[ParticipantsPanel] Cannot publish data: Room not connected', room.state);
      toast({
        title: "Connection Issue",
        description: "Cannot toggle camera while reconnecting. Please try again.",
        variant: "destructive",
      });
      return;
    }
    
    // Fix for TC-E008: Check if participant still exists in room
    const targetParticipant = Array.from(room.remoteParticipants.values())
      .find(p => p.identity === participant.identity);
    
    if (!targetParticipant) {
      console.warn('[ParticipantsPanel] Participant no longer in room:', participant.identity);
      toast({
        title: "Participant Left",
        description: `${participant.name || participant.identity} has left the session`,
        variant: "destructive",
      });
      return;
    }
    
    try {
      // Send direct enable/disable command via data channel
      const encoder = new TextEncoder();
      const messageData = {
        type: 'admin_video_toggle',
        targetIdentity: participant.identity,
        disable: disable,
        timestamp: Date.now(),
      };
      const data = encoder.encode(JSON.stringify(messageData));
      
      console.log('[ParticipantsPanel] Publishing admin_video_toggle:', messageData);
      await resilientPublishData(data, 'admin_video_toggle');
      console.log('[ParticipantsPanel] Successfully published admin_video_toggle');
      
      toast({
        title: disable ? "📹 Camera Disabled" : "📹 Camera Enabled",
        description: `${participant.name || participant.identity}'s camera ${disable ? 'has been disabled' : 'is now enabled'}`,
      });
    } catch (error) {
      console.error('[ParticipantsPanel] Error toggling camera:', error, {
        identity: participant.identity,
        disable,
        roomState: room?.state
      });
      toast({
        title: "Error",
        description: "Failed to toggle camera",
        variant: "destructive",
      });
    }
  };

  if (!isOpen) return null;

  // Group participants by role
  const groupedParticipants = {
    speakers: participants.filter(p => {
      try {
        const metadata = p.metadata ? JSON.parse(p.metadata) : {};
        return metadata.role === 'speaker' || metadata.role === 'swamiji' || metadata.role === 'host' || metadata.role === 'swami';
      } catch (e) {
        return false;
      }
    }),
    admins: participants.filter(p => {
      try {
        const metadata = p.metadata ? JSON.parse(p.metadata) : {};
        // Include super_admin, admin, organization_admin, org_admin, facilitator
        return metadata.role === 'organization_admin' || metadata.role === 'org_admin' || metadata.role === 'facilitator' || metadata.role === 'admin' || metadata.role === 'super_admin';
      } catch (e) {
        return false;
      }
    }),
    seekers: participants.filter(p => {
      try {
        const metadata = p.metadata ? JSON.parse(p.metadata) : {};
        return metadata.role === 'seeker' || metadata.role === 'participant' || metadata.role === 'devotee' || !metadata.role;
      } catch (e) {
        return true;
      }
    }),
  };

  return (
    <div className="lk-participants-panel">
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">
            Participants ({participants.length})
          </h3>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowParticipantNames(!showParticipantNames)}
              className="h-8 w-8 p-0"
              title={showParticipantNames ? "Hide participant names" : "Show participant names"}
            >
              {showParticipantNames ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </Button>
            {/* Reset pin button - visible when a participant is pinned */}
            <PinnedResetButton />
            {onClose && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setShowAllGroups(false);
                  onClose();
                }}
                className="h-8 w-8 p-0"
                title="Close participants panel"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
      <ScrollArea className="h-full">
        <div>
          {/* Speakers Group */}
          {groupedParticipants.speakers.length > 0 && (
            <div className="border-b border-border last:border-b-0">
              <div className="px-4 py-2 bg-primary/5 sticky top-0 z-10">
                <span className="text-xs font-semibold text-primary">🎤 SPEAKERS & SWAMIJIS ({groupedParticipants.speakers.length})</span>
              </div>
              {groupedParticipants.speakers.map((participant) => (
                <ParticipantRow 
                  key={participant.identity}
                  participant={participant}
                  showParticipantNames={showParticipantNames}
                  isLocal={participant.identity === localParticipant?.identity}
                  canControlParticipants={canControlParticipants}
                  onClose={onClose}
                  onHideGroups={handleHideGroupsAndClose}
                  handRaisedParticipants={handRaisedParticipants}
                  allowedParticipants={allowedParticipants}
                  adminMutedParticipants={adminMutedParticipants}
                  adminEnabledSpeakers={adminEnabledSpeakers}
                  adminEnabledVideos={adminEnabledVideos}
                  adminDisabledVideos={adminDisabledVideos}
                  onMuteParticipant={handleMuteParticipant}
                  onToggleSpeaker={async (p, enable) => {
                    await handleToggleSpeaker(p, enable);
                    if (enable) {
                      setAdminEnabledSpeakers(prev => new Set([...prev, p.identity]));
                    } else {
                      setAdminEnabledSpeakers(prev => {
                        const updated = new Set(prev);
                        updated.delete(p.identity);
                        return updated;
                      });
                    }
                  }}
                  onEnableCamera={handleEnableCamera}
                  onToggleCamera={handleToggleCamera}
                  onDisableVideo={handleDisableVideo}
                  onKickParticipant={handleKickParticipant}
                />
              ))}
            </div>
          )}

          {/* Non-Speaker Groups - Admins & Seekers */}
          {showAllGroups && (
            <>
              {/* Org Admins/Facilitators Group */}
              {groupedParticipants.admins.length > 0 && (
                <div className="border-b border-border last:border-b-0">
                  <div className="px-4 py-2 bg-amber-500/5 sticky top-0 z-10">
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">⚙️ ADMINS & FACILITATORS ({groupedParticipants.admins.length})</span>
                  </div>
                  {groupedParticipants.admins.map((participant) => (
                    <ParticipantRow 
                      key={participant.identity}
                      participant={participant}
                      showParticipantNames={showParticipantNames}
                      isLocal={participant.identity === localParticipant?.identity}
                      canControlParticipants={canControlParticipants}
                      onClose={onClose}
                      onHideGroups={handleHideGroupsAndClose}
                      handRaisedParticipants={handRaisedParticipants}
                      allowedParticipants={allowedParticipants}
                      adminMutedParticipants={adminMutedParticipants}
                      adminEnabledSpeakers={adminEnabledSpeakers}
                      adminEnabledVideos={adminEnabledVideos}
                      adminDisabledVideos={adminDisabledVideos}
                      onMuteParticipant={handleMuteParticipant}
                      onToggleSpeaker={async (p, enable) => {
                        await handleToggleSpeaker(p, enable);
                        if (enable) {
                          setAdminEnabledSpeakers(prev => new Set([...prev, p.identity]));
                        } else {
                          setAdminEnabledSpeakers(prev => {
                            const updated = new Set(prev);
                            updated.delete(p.identity);
                            return updated;
                          });
                        }
                      }}
                      onEnableCamera={handleEnableCamera}
                      onToggleCamera={handleToggleCamera}
                      onDisableVideo={handleDisableVideo}
                      onKickParticipant={handleKickParticipant}
                    />
                  ))}
                </div>
              )}

              {/* Seekers/Participants Group */}
              {groupedParticipants.seekers.length > 0 && (
                <div>
                  <div className="px-4 py-2 bg-blue-500/5 sticky top-0 z-10">
                    <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">👥 DEVOTEES & SEEKERS ({groupedParticipants.seekers.length})</span>
                  </div>
                  {groupedParticipants.seekers.map((participant) => (
                    <ParticipantRow 
                      key={participant.identity}
                      participant={participant}
                      showParticipantNames={showParticipantNames}
                      isLocal={participant.identity === localParticipant?.identity}
                      canControlParticipants={canControlParticipants}
                      onClose={onClose}
                      onHideGroups={handleHideGroupsAndClose}
                      handRaisedParticipants={handRaisedParticipants}
                      allowedParticipants={allowedParticipants}
                      adminMutedParticipants={adminMutedParticipants}
                      adminEnabledSpeakers={adminEnabledSpeakers}
                      adminEnabledVideos={adminEnabledVideos}
                      adminDisabledVideos={adminDisabledVideos}
                      onMuteParticipant={handleMuteParticipant}
                      onToggleSpeaker={async (p, enable) => {
                        await handleToggleSpeaker(p, enable);
                        if (enable) {
                          setAdminEnabledSpeakers(prev => new Set([...prev, p.identity]));
                        } else {
                          setAdminEnabledSpeakers(prev => {
                            const updated = new Set(prev);
                            updated.delete(p.identity);
                            return updated;
                          });
                        }
                      }}
                      onEnableCamera={handleEnableCamera}
                      onToggleCamera={handleToggleCamera}
                      onDisableVideo={handleDisableVideo}
                      onKickParticipant={handleKickParticipant}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

// Participant Row Component - reusable component for each participant
interface ParticipantRowProps {
  participant: Participant;
  showParticipantNames: boolean;
  isLocal: boolean;
  canControlParticipants: boolean;
  onClose?: () => void;
  onHideGroups?: () => void;
  handRaisedParticipants: Map<string, { order?: number }>;
  allowedParticipants: Set<string>;
  adminMutedParticipants: Set<string>;
  adminEnabledSpeakers: Set<string>;
  adminEnabledVideos: Set<string>;
  adminDisabledVideos: Set<string>;
  onMuteParticipant: (participant: Participant) => Promise<void>;
  onToggleSpeaker: (participant: Participant, enable: boolean) => Promise<void>;
  onEnableCamera: (participant: Participant) => Promise<void>;
  onToggleCamera: (participant: Participant, disable: boolean) => Promise<void>;
  onDisableVideo: (participant: Participant) => Promise<void>;
  onKickParticipant: (participant: Participant) => Promise<void>;
}

function ParticipantRow({
  participant,
  showParticipantNames,
  isLocal,
  canControlParticipants,
  onClose,
  onHideGroups,
  handRaisedParticipants,
  allowedParticipants,
  adminMutedParticipants,
  adminEnabledSpeakers,
  adminEnabledVideos,
  adminDisabledVideos,
  onMuteParticipant,
  onToggleSpeaker,
  onEnableCamera,
  onToggleCamera,
  onDisableVideo,
  onKickParticipant,
}: ParticipantRowProps) {
  const isAudioEnabled = participant.isMicrophoneEnabled;
  const isVideoEnabled = participant.isCameraEnabled;
  
  let metadata: Record<string, unknown> = {};
  try {
    metadata = participant.metadata ? JSON.parse(participant.metadata) : {};
  } catch (e) {
    metadata = {};
  }

  // Narrow metadata to known shape for safe access
  const md = metadata as { handRaised?: boolean; role?: string };

  // Check hand raised from centralized store
  const hasHandRaised = handRaisedParticipants.has(participant.identity);
  
  // Get hand raise order if raised
  const handRaiseData = handRaisedParticipants.get(participant.identity);
  const handRaiseOrder = handRaiseData?.order;
  
  const isHost = md.role === 'host' || md.role === 'swami' || md.role === 'swamiji' || md.role === 'speaker';
  const isSeekerRole = md.role === 'seeker' || md.role === 'participant' || md.role === 'devotee' || !md.role;

  return (
    <div 
      className={`participant-item ${hasHandRaised ? 'ring-1 ring-primary' : ''} rounded px-2 py-1 hover:bg-muted/50 transition-colors`}
    >
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className={`participant-name truncate ${hasHandRaised ? 'font-semibold text-primary' : ''}`}>
                {showParticipantNames ? (
                  <>
                    {participant.name || participant.identity}
                    {isLocal && ' (You)'}
                    {' '}{getRoleIcon(md.role, isHost)}
                    {hasHandRaised && ' ✋'}
                    {handRaiseOrder && <span className="text-xs bg-primary text-primary-foreground px-2 py-0.5 rounded-full ml-1">#{handRaiseOrder}</span>}
                  </>
                ) : (
                  <>
                    {isLocal ? 'You' : 'Participant'}
                    {' '}{getRoleIcon(md.role, isHost)}
                    {hasHandRaised && ' ✋'}
                    {handRaiseOrder && <span className="text-xs bg-primary text-primary-foreground px-2 py-0.5 rounded-full ml-1">#{handRaiseOrder}</span>}
                  </>
                )}
              </span>
            </TooltipTrigger>
            {showParticipantNames && (participant.name || participant.identity) && (
              <TooltipContent side="right" className="max-w-xs break-words">
                {participant.name || participant.identity}
              </TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>
      </div>
      <div className="participant-status flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        <PinButton participant={participant} />
        {hasHandRaised && (
          <Hand className={`animate-bounce ${isLocal ? 'h-5 w-5 text-primary' : 'h-4 w-4 text-primary'}`} />
        )}
        
        {/* Admin controls - only show for authorized users on OTHER participants and only for seekers/devotees */}
        {canControlParticipants && !isLocal && isSeekerRole ? (
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            {/* Single Grant/Revoke Permission Button - admins only control permissions for seekers */}
            <Button
              size="icon"
              variant="ghost"
              onClick={(e) => {
                e.stopPropagation();
                // If already has permission, revoke it; otherwise grant it
                const hasPermission = adminEnabledSpeakers.has(participant.identity);
                onToggleSpeaker(participant, !hasPermission);
              }}
              className={`h-6 w-6 p-0 ${
                adminEnabledSpeakers.has(participant.identity)
                  ? 'hover:bg-red-100 dark:hover:bg-red-900/20'
                  : 'hover:bg-green-100 dark:hover:bg-green-900/20'
              }`}
              title={adminEnabledSpeakers.has(participant.identity)
                ? "Revoke audio & video permissions" 
                : "Grant audio & video permissions"}
            >
              <CheckCircle className={`h-3 w-3 ${
                adminEnabledSpeakers.has(participant.identity)
                  ? 'text-gray-400 dark:text-gray-500'
                  : 'text-green-600 dark:text-green-400'
              }`} />
            </Button>
            
            {/* Kick Button - always available */}
            <Button
              size="icon"
              variant="ghost"
              onClick={(e) => {
                e.stopPropagation();
                onKickParticipant(participant);
              }}
              className="h-6 w-6 p-0 hover:bg-destructive/10"
              title="Remove participant"
            >
              <X className="h-3 w-3 text-destructive" />
            </Button>
          </div>
        ) : (
          <>
            {isAudioEnabled ? (
              <div className="flex items-center justify-center h-5 w-5 rounded-md bg-green-100 dark:bg-green-900/30">
                <Mic className="h-3 w-3 text-green-700 dark:text-green-400" />
              </div>
            ) : (
              <div className="flex items-center justify-center h-5 w-5 rounded-md bg-gray-100 dark:bg-gray-800">
                <MicOff className="h-3 w-3 text-gray-500 dark:text-gray-400" />
              </div>
            )}
            {isVideoEnabled ? (
              <div className="flex items-center justify-center h-5 w-5 rounded-md bg-blue-100 dark:bg-blue-900/30">
                <Video className="h-3 w-3 text-blue-700 dark:text-blue-400" />
              </div>
            ) : (
              <div className="flex items-center justify-center h-5 w-5 rounded-md bg-gray-100 dark:bg-gray-800">
                <VideoOff className="h-3 w-3 text-gray-500 dark:text-gray-400" />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// Small pin button component used inside ParticipantRow
function PinButton({ participant }: { participant: Participant }) {
  const { pinnedParticipantIdentity, setPinnedParticipantIdentity } = usePinnedParticipant();

  const isPinned = pinnedParticipantIdentity === participant.identity;

  return (
    <Button
      size="icon"
      variant={isPinned ? 'secondary' : 'ghost'}
      onClick={(e) => {
        e.stopPropagation();
        setPinnedParticipantIdentity(isPinned ? null : participant.identity);
      }}
      className="h-6 w-6 p-0"
      title={isPinned ? 'Unpin from main screen' : 'Pin to main screen'}
    >
      <MapPin className={`h-3 w-3 ${isPinned ? 'text-primary' : 'text-muted-foreground'}`} />
    </Button>
  );
}

// Reset button displayed in the ParticipantsPanel header (declared here to keep file local)
function PinnedResetButton() {
  const { pinnedParticipantIdentity, resetPin } = usePinnedParticipant();
  if (!pinnedParticipantIdentity) return null;

  return (
    <Button
      size="sm"
      variant="ghost"
      onClick={() => resetPin()}
      className="h-8 w-8 p-0"
      title="Reset pinned participant"
    >
      <RotateCw className="h-4 w-4" />
    </Button>
  );
}
