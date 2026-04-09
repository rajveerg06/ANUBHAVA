import React, { useState, useEffect, useMemo } from 'react';
import type { Participant as LKParticipant, RoomConnectOptions } from 'livekit-client';
import { LiveKitRoom, LayoutContextProvider, useMaybeRoomContext } from '@livekit/components-react';
import '@livekit/components-styles';
import './livekit-custom.css';
import './livekit-custom-role.css';
import { Card, CardContent } from '@/components/ui/card';
import { ParticipantsPanel } from './ParticipantsPanel';
import { ChatPanel } from './ChatPanel';
import { FullscreenVideoLayout } from './FullscreenVideoLayout';
import { HandRaiseProvider } from '@/contexts/HandRaiseContext';
import { PinnedParticipantProvider } from '@/contexts/PinnedParticipantContext';
import { ParticipantCounter } from './ParticipantCounter';
import { useToast } from '@/hooks/use-toast';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface LiveKitRoomProps {
  token: string;
  serverUrl: string;
  onDisconnect: () => void;
  sessionId: string;
  sessionRequestId: string;
  sessionEndTime: Date;
}

function ParticipantNotificationHandler({ sessionId }: { sessionId: string }) {
  const room = useMaybeRoomContext();
  console.log('ParticipantNotificationHandler: Rendering for session', sessionId);

  useEffect(() => {
    if (!room) return;

    const listenerKey = 'participant_listener_active';

    // Check if we already have this listener active globally
    if (localStorage.getItem(listenerKey)) {
      console.log('Participant listener already active globally, skipping');
      return;
    }

    const handleParticipantConnected = async (participant: LKParticipant) => {
      console.log('Participant connected event:', {
        name: participant.name,
        isLocal: participant.isLocal,
        identity: participant.identity
      });

      // Don't notify about our own join
      if (participant.isLocal) {
        console.log('Skipping notification for local participant');
        return;
      }

      // Check if we've already notified about this participant globally
      const notifiedKey = `notified_participant_${participant.identity}`;
      const alreadyNotified = localStorage.getItem(notifiedKey);
      console.log('Checking localStorage for participant notification:', notifiedKey, 'exists:', !!alreadyNotified);
      if (alreadyNotified) {
        console.log('Already notified about this participant globally:', participant.name);
        return;
      }

      try {
        // Get event details first
        const { data: eventData, error: eventError } = await supabase
          .from('events')
          .select('id, title, organization_id')
          .eq('livekit_room_id', sessionId)
          .single();

        if (eventError || !eventData) {
          console.error('Could not find event for room:', sessionId, eventError);
          return;
        }

        // Also check for this specific event-participant combination
        const eventNotifiedKey = `notified_${eventData.id}_${participant.identity}`;
        const alreadyNotifiedForEvent = localStorage.getItem(eventNotifiedKey);
        if (alreadyNotifiedForEvent) {
          console.log('Already notified about this participant for this event:', participant.name);
          // Still mark globally to prevent future notifications
          localStorage.setItem(notifiedKey, 'true');
          return;
        }

        // Mark this participant as notified immediately to prevent duplicates
        localStorage.setItem(notifiedKey, 'true');
        console.log('Set notification flag in localStorage:', notifiedKey);

        console.log('Found event:', eventData.title, 'for participant:', participant.name);

        // Check if we already have a notification for this participant joining this event
        const { data: existingNotification, error: checkError } = await supabase
          .from('notifications')
          .select('id, metadata')
          .eq('type', 'participant_joined')
          .eq('metadata->>event_id', eventData.id.toString())
          .eq('metadata->>participant_name', participant.name)
          .limit(1);

        if (checkError) {
          console.error('Error checking for existing notification:', checkError);
          return;
        }

        console.log('Database check for participant:', participant.name, 'event_id:', eventData.id.toString(), 'existing:', existingNotification);

        // If notification already exists, don't create another one
        if (existingNotification && existingNotification.length > 0) {
          console.log('Notification already exists for participant join:', participant.name);
          // Mark as notified to prevent future attempts
          localStorage.setItem(eventNotifiedKey, 'true');
          localStorage.setItem(notifiedKey, 'true');
          return;
        }

        // Mark this participant as notified immediately to prevent duplicates
        localStorage.setItem(notifiedKey, 'true');
        localStorage.setItem(eventNotifiedKey, 'true');

        // Get all facilitators and swamijis who should be notified
        const { data: facilitators, error: facilitatorsError } = await supabase
          .from('user_roles')
          .select('user_id')
          .eq('role', 'facilitator');

        const { data: swamijis, error: swamijisError } = await supabase
          .from('user_roles')
          .select('user_id')
          .eq('role', 'swamiji');

        if (facilitatorsError || swamijisError) {
          console.error('Error fetching facilitators/swamijis:', facilitatorsError || swamijisError);
          return;
        }

        // Get organization admins if event has organization
        let orgAdmins: Array<{ user_id?: string }> = [];
        if (eventData.organization_id) {
          const { data: orgAdminRoles, error: orgAdminRolesError } = await supabase
            .from('user_roles')
            .select('user_id')
            .eq('role', 'organization_admin');

          if (!orgAdminRolesError && orgAdminRoles && orgAdminRoles.length > 0) {
            // Filter org admins that belong to this organization
            const { data: orgProfiles } = await supabase
              .from('profiles')
              .select('user_id')
              .eq('organization_id', eventData.organization_id)
              .in('user_id', orgAdminRoles.map(r => r.user_id));

            orgAdmins = orgProfiles || [];
          }
        }

        // Get current user to exclude them from notifications
        const { data: { user: currentUser } } = await supabase.auth.getUser();

        // Combine all users to notify, excluding current user
        const allUserIds = new Set([
          ...(facilitators?.map(u => u.user_id) || []),
          ...(swamijis?.map(u => u.user_id) || []),
          ...(orgAdmins?.map(a => a.user_id) || [])
        ].filter(userId => userId !== currentUser?.id));

        // Create notifications for all relevant users
        const notifications = Array.from(allUserIds).map(userId => ({
          user_id: userId,
          type: 'participant_joined',
          title: 'Participant Joined Event',
          message: `${participant.name || 'A participant'} joined "${eventData.title}"`,
          metadata: {
            event_id: eventData.id,
            participant_name: participant.name,
            livekit_room_id: sessionId
          }
        }));

        if (notifications.length > 0) {
          const { error: notifError } = await supabase
            .from('notifications')
            .insert(notifications);

          if (notifError) {
            console.error('Error creating participant join notifications:', notifError);
            // If notification creation failed, remove the flag so it can be retried
            localStorage.removeItem(notifiedKey);
            console.log('Removed notification flag due to error:', notifiedKey);
          } else {
            console.log(`Created ${notifications.length} notifications for participant join: ${participant.name}`);
          }
        }
      } catch (error) {
        console.error('Error in participant join notification:', error);
      }
    };

    room.on('participantConnected', handleParticipantConnected);

    // Mark as active globally
    localStorage.setItem(listenerKey, 'true');

    return () => {
      room.off('participantConnected', handleParticipantConnected);
      // Keep the flag active to prevent other instances from creating listeners
      // Only clear it when the entire app unmounts
    };
  }, [room, sessionId]);

  return null; // This component doesn't render anything
}

// Component to force disable audio/video for seekers/devotees on initial connection ONLY
function AudioVideoDisabler({ userRole }: { userRole?: string | null }) {
  const room = useMaybeRoomContext();
  const initializedRef = React.useRef(false);

  React.useEffect(() => {
    if (!room || (userRole !== 'seeker' && userRole !== 'devotee') || initializedRef.current) return;

    // Function to disable audio/video
    const disableMedia = () => {
      try {
        const localParticipant = room.localParticipant;
        if (localParticipant) {
          localParticipant.setMicrophoneEnabled(false);
          localParticipant.setCameraEnabled(false);
          initializedRef.current = true;
          console.log('[AudioVideoDisabler] Initial disable completed for', userRole);
          return true;
        }
        return false;
      } catch (e) {
        console.error('[AudioVideoDisabler] Error on initial disable:', e);
        return false;
      }
    };

    // Try immediately
    if (disableMedia()) return;

    // If localParticipant not available yet, listen for connection
    const handleConnected = () => {
      // Small delay to ensure localParticipant is fully initialized
      setTimeout(() => {
        disableMedia();
      }, 100);
    };

    room.on('connected', handleConnected);

    // Also try after a short delay in case we're already connected
    const timeoutId = setTimeout(() => {
      if (!initializedRef.current) {
        disableMedia();
      }
    }, 500);

    return () => {
      room.off('connected', handleConnected);
      clearTimeout(timeoutId);
    };
  }, [room, userRole]);

  return null;
}


export default function LiveKitRoomComponent({ token, serverUrl, onDisconnect, sessionId, sessionRequestId, sessionEndTime }: LiveKitRoomProps) {
  // No early returns before hooks; Edge handling occurs after hooks below

  const [participantsPanelOpen, setParticipantsPanelOpen] = useState(false);
  const [chatPanelOpen, setChatPanelOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(true); // START HIDDEN
  const [unreadMessageCount, setUnreadMessageCount] = useState(0);
  const { toast } = useToast();
  const [hasShownEndNotice, setHasShownEndNotice] = useState(false);
  const liveKitConnectOptions = useMemo<RoomConnectOptions>(() => {
    // Optional knobs for degraded networks. Defaults are conservative and can be overridden per environment.
    const forceRelay = import.meta.env.VITE_LIVEKIT_FORCE_RELAY === 'true';
    const peerConnectionTimeoutMs = Number(import.meta.env.VITE_LIVEKIT_PC_TIMEOUT_MS ?? 60000);
    const websocketTimeoutMs = Number(import.meta.env.VITE_LIVEKIT_WS_TIMEOUT_MS ?? 30000);
    const maxRetries = Number(import.meta.env.VITE_LIVEKIT_CONNECT_MAX_RETRIES ?? 3);

    return {
      peerConnectionTimeout: Number.isFinite(peerConnectionTimeoutMs) ? peerConnectionTimeoutMs : 60000,
      websocketTimeout: Number.isFinite(websocketTimeoutMs) ? websocketTimeoutMs : 30000,
      maxRetries: Number.isFinite(maxRetries) ? maxRetries : 3,
      rtcConfig: {
        // relay=true prefers TURN paths and helps avoid flaky direct UDP paths on hostile networks.
        iceTransportPolicy: forceRelay ? 'relay' : 'all',
      },
    };
  }, []);
  

  // Auto-manage sidebar visibility based on panel states
  React.useEffect(() => {
    const shouldHideSidebar = !participantsPanelOpen && !chatPanelOpen;
    setSidebarHidden(prev => {
      if (prev === shouldHideSidebar) return prev;
      console.log('[LiveKitRoom] EFFECT - Setting sidebar hidden to:', shouldHideSidebar, 'because Participants:', participantsPanelOpen, 'Chat:', chatPanelOpen);
      return shouldHideSidebar;
    });
  }, [participantsPanelOpen, chatPanelOpen]);

  // Log initial render and subsequent relevant state changes
  React.useEffect(() => {
    console.log('[LiveKitRoom] INITIAL RENDER - Sidebar hidden:', sidebarHidden, 'Participants:', participantsPanelOpen, 'Chat:', chatPanelOpen);
  }, [sidebarHidden, participantsPanelOpen, chatPanelOpen]);

  console.log('LiveKitRoomComponent: Rendering with', { token: !!token, serverUrl: !!serverUrl, sessionId, sessionRequestId });

  // Get current user's role to determine video access
  const { data: userRole, isLoading: isLoadingRole } = useQuery({
    queryKey: ['user-role-video-access'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.id) return null;

      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) {
        console.error('LiveKitRoom: error fetching user role', error);
        return null;
      }

      console.log('LiveKitRoom: userRole for video access ->', data?.role);
      return data?.role || null;
    },
  });

  // Determine default mic and video state based on role
  // Swamiji, speaker, org_admin: Join with MIC and VIDEO DISABLED (must enable manually)
  // Seekers: Join with MIC DISABLED (can't unmute without admin permission)
  const enableVideo = false; // All roles join with video disabled by default
  const enableAudio = false; // All roles join with audio disabled by default

  console.log('LiveKitRoom: Video access enabled for role:', userRole, 'isLoading:', isLoadingRole, '->', enableVideo);
  console.log('LiveKitRoom: Audio access enabled for role:', userRole, 'isLoading:', isLoadingRole, '->', enableAudio);

  // Don't automatically show sidebar - let user toggle it explicitly
  // useEffect(() => {
  //   if (userRole === 'swamiji') {
  //     setSidebarHidden(false);
  //   }
  // }, [userRole]);

  // Monitor session time and show informational notices
  useEffect(() => {
    const checkSessionTime = () => {
      const now = new Date();
      const timeRemaining = sessionEndTime.getTime() - now.getTime();
      
      // Show one-time notice when scheduled time passes
      if (timeRemaining <= 0 && !hasShownEndNotice) {
        toast({
          title: "Scheduled Time Passed",
          description: "The scheduled session time has ended, but you can continue until everyone leaves.",
          variant: "default",
          duration: 8000,
        });
        setHasShownEndNotice(true);
        return;
      }
      
      // Show 5-minute warning
      if (timeRemaining <= 5 * 60 * 1000 && timeRemaining > 4.9 * 60 * 1000 && !hasShownEndNotice) {
        toast({
          title: "Session Time Ending Soon",
          description: "The scheduled session time ends in 5 minutes. You can continue until everyone leaves.",
          variant: "default",
        });
      }
    };

    checkSessionTime();
    const interval = setInterval(checkSessionTime, 30000);
    
    return () => clearInterval(interval);
  }, [sessionEndTime, toast, hasShownEndNotice]);

  const handleDisconnect = () => {
    console.log('Manual disconnect triggered');
    onDisconnect();
  };

  const toggleParticipantsPanel = () => {
    const newState = !participantsPanelOpen;
    console.log('[LiveKitRoom] Toggling participants panel from', participantsPanelOpen, 'to', newState);
    setParticipantsPanelOpen(newState);
    // When opening participants, close chat if it's open
    if (newState && chatPanelOpen) {
      setChatPanelOpen(false);
    }
  };

  const toggleChatPanel = () => {
    const newState = !chatPanelOpen;
    console.log('[LiveKitRoom] Toggling chat panel from', chatPanelOpen, 'to', newState);
    setChatPanelOpen(newState);
    // When opening chat, close participants if it's open
    if (newState && participantsPanelOpen) {
      setParticipantsPanelOpen(false);
    }
  };

  const toggleSidebar = () => {
    setSidebarHidden(!sidebarHidden);
  };

  const toggleFullscreen = () => {
    // No-op - always fullscreen
  };

  return (
    <Card className="overflow-hidden h-screen w-screen fixed inset-0 z-50 rounded-none">
      <CardContent className="p-0">
        <div className="w-screen h-screen relative overflow-hidden" data-fullscreen="true">
          <LiveKitRoom
            token={token}
            serverUrl={serverUrl}
            connect={true}
            connectOptions={liveKitConnectOptions}
            video={enableVideo}
            audio={enableAudio}
            onDisconnected={(reason) => {
              console.log('LiveKitRoom: Disconnected with reason:', reason);
              handleDisconnect();
            }}
            onConnected={() => {
              console.log('LiveKitRoom: Connected successfully');
            }}
          >
            <LayoutContextProvider>
              <HandRaiseProvider>
                <PinnedParticipantProvider>
                <ParticipantNotificationHandler sessionId={sessionId} />
                <AudioVideoDisabler userRole={userRole} />
                <FullscreenVideoLayout
                  onDisconnect={handleDisconnect}
                  sessionId={sessionRequestId}
                  roomId={sessionId}
                  participantsPanelOpen={participantsPanelOpen}
                  onToggleParticipants={toggleParticipantsPanel}
                  chatPanelOpen={chatPanelOpen}
                  onToggleChat={toggleChatPanel}
                  onToggleFullscreen={toggleFullscreen}
                  isFullscreen={true}
                  sidebarHidden={sidebarHidden}
                  onToggleSidebar={toggleSidebar}
                  unreadMessageCount={unreadMessageCount}
                  onUnreadCountChange={setUnreadMessageCount}
                  userRole={userRole}
                />
                </PinnedParticipantProvider>
              </HandRaiseProvider>
            </LayoutContextProvider>
          </LiveKitRoom>
        </div>
      </CardContent>
    </Card>
  );
}
