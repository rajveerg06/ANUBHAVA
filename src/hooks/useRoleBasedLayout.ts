import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParticipants, useLocalParticipant, useMaybeRoomContext } from '@livekit/components-react';
import { Participant } from 'livekit-client';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/auth/AuthContext';

export type LayoutType = 'grid' | 'dominant-speaker' | 'swamiji-split' | 'collab' | 'carousel';

interface RoleBasedLayoutResult {
  layoutType: LayoutType;
  dominantParticipantIdentity: string | null;
  swamijiIdentities: string[];
  isCurrentUserSwamiji: boolean;
  dominantParticipantRole?: 'swamiji' | 'participant'; // Role of the current dominant speaker
  isCurrentUserOrgAdmin: boolean;
}

export function useRoleBasedLayout(): RoleBasedLayoutResult {
  const { user } = useAuth();
  const participants = useParticipants();
  const { localParticipant } = useLocalParticipant();
  const room = useMaybeRoomContext();
  
  const [isCurrentUserSwamiji, setIsCurrentUserSwamiji] = useState(false);
  const [isCurrentUserOrgAdmin, setIsCurrentUserOrgAdmin] = useState(false);
  const [layoutType, setLayoutType] = useState<LayoutType>('grid');
  const [dominantParticipantIdentity, setDominantParticipantIdentity] = useState<string | null>(null);
  const [swamijiIdentities, setSwamijiIdentities] = useState<string[]>([]);
  const [activeSpeaker, setActiveSpeaker] = useState<string | null>(null);
  const [dominantParticipantRole, setDominantParticipantRole] = useState<'swamiji' | 'participant'>('swamiji');
  
  // Timeout for debouncing speaker clearing (when there's a brief pause)
  const clearSpeakerTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Keep track of participants in a ref to avoid dependency issues
  const participantsRef = useRef(participants);
  const swamijiIdentitiesRef = useRef<string[]>([]);

  // Create a stable key based on participant identities and metadata
  const participantsKey = useMemo(() => {
    return participants
      .map(p => `${p.identity}:${p.metadata}`)
      .sort()
      .join('|');
  }, [participants]);

  // Track processed keys to avoid repeated processing
  const [processedKeys, setProcessedKeys] = useState<Set<string>>(new Set());

  // Fetch current user's role
  useEffect(() => {
    const fetchCurrentUserRole = async () => {
      if (!user?.id) {
        return;
      }

      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .single();

      if (error) {
        return;
      }

      if (data) {
        const isOrgAdmin = data.role === 'organization_admin';
        const isSwamiji = data.role === 'swamiji' || data.role === 'speaker';
        setIsCurrentUserSwamiji(isSwamiji);
        setIsCurrentUserOrgAdmin(isOrgAdmin);
      }
    };

    fetchCurrentUserRole();
  }, [user?.id]);

  // Monitor active speakers - update dominant participant when speaker changes
  useEffect(() => {
    if (!room) {
      return;
    }

    const handleActiveSpeakersChanged = (speakers: Participant[]) => {
      // Clear any pending timeout to clear the speaker
      if (clearSpeakerTimeoutRef.current) {
        clearTimeout(clearSpeakerTimeoutRef.current);
        clearSpeakerTimeoutRef.current = null;
      }
      
      if (speakers.length > 0) {
        const speaker = speakers[0];
        setActiveSpeaker(String(speaker.identity));
        
        // Determine if speaker is swamiji or regular participant using ref
        const speakerRole = swamijiIdentitiesRef.current.includes(String(speaker.identity)) ? 'swamiji' : 'participant';
        setDominantParticipantRole(speakerRole);
      } else {
        // No active speakers detected - check if the current speaker still has microphone enabled
        if (activeSpeaker) {
          const previousSpeaker = participantsRef.current.find(p => p.identity === activeSpeaker);
          if (previousSpeaker && previousSpeaker.isMicrophoneEnabled) {
            // Microphone is still ON - keep them as dominant speaker (even if paused/not speaking)
            return;
          }
        }

        // Check if any participant (swamji or non-swamji) has microphone enabled
        const participantWithMicOn = participantsRef.current.find(p => p.isMicrophoneEnabled);

        if (participantWithMicOn) {
          // There's someone with microphone ON - make them the dominant speaker
          const participantRole = swamijiIdentitiesRef.current.includes(participantWithMicOn.identity) ? 'swamiji' : 'participant';
          setActiveSpeaker(participantWithMicOn.identity);
          setDominantParticipantRole(participantRole);
          return;
        }
      }
    };

    // Attach listeners
    room.on('activeSpeakersChanged', handleActiveSpeakersChanged);
    
    // Polling mechanism to check for microphone-enabled swamijis
    const pollForMicrophoneEnabledSwamijis = () => {
      if (!participantsRef.current || participantsRef.current.length === 0) return;
      
      const swamijiWithMicOn = participantsRef.current.find(p => {
        try {
          const metadata = p.metadata ? JSON.parse(p.metadata) : {};
          const isSwamiji = metadata.role === 'swamiji' || metadata.role === 'speaker' || metadata.role === 'organization_admin' || metadata.role === 'org_admin';
          return isSwamiji && p.isMicrophoneEnabled;
        } catch (e) {
          return false;
        }
      });

      if (swamijiWithMicOn && !activeSpeaker) {
        setActiveSpeaker(swamijiWithMicOn.identity);
      } else if (!swamijiWithMicOn && activeSpeaker) {
        // Check if the current active speaker still has mic ON
        const currentSpeaker = participantsRef.current.find(p => p.identity === activeSpeaker);
        if (!currentSpeaker || !currentSpeaker.isMicrophoneEnabled) {
          setActiveSpeaker(null);
        }
      }
    };

    // Start polling for microphone-enabled participants
    const pollInterval = setInterval(pollForMicrophoneEnabledSwamijis, 200);
    
    return () => {
      room.off('activeSpeakersChanged', handleActiveSpeakersChanged);
      // Clear timeout on cleanup
      if (clearSpeakerTimeoutRef.current) {
        clearTimeout(clearSpeakerTimeoutRef.current);
        clearSpeakerTimeoutRef.current = null;
      }
      // Clear polling interval
      if (pollInterval) {
        clearInterval(pollInterval);
      }
    };
  }, [room, activeSpeaker]);

  // Keep ref updated
  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  // Periodically check audio levels to detect who is speaking (primary detection method)
  // This monitors the actual microphone input to identify active speakers
  useEffect(() => {
    if (participantsRef.current.length === 0 || !room) return;

    const checkAudioLevels = () => {
      let activeSpeakerFound: string | null = null;
      
      // IMPORTANT: Use room's activeSpeakers for accurate detection across all participants
      // This works for both local and remote participants
      if (room.activeSpeakers && room.activeSpeakers.length > 0) {
        // Get the first (primary) active speaker
        activeSpeakerFound = room.activeSpeakers[0].identity;
      }

      // Update active speaker if changed
      if (activeSpeakerFound && activeSpeakerFound !== activeSpeaker) {
        // Clear any pending timeout to clear the speaker
        if (clearSpeakerTimeoutRef.current) {
          clearTimeout(clearSpeakerTimeoutRef.current);
          clearSpeakerTimeoutRef.current = null;
        }
        
        setActiveSpeaker(activeSpeakerFound);
      } else if (!activeSpeakerFound && activeSpeaker !== null) {
        // No active speakers detected - check if the previous speaker's microphone is actually OFF
        const previousSpeaker = participantsRef.current.find(p => p.identity === activeSpeaker);
        if (previousSpeaker && previousSpeaker.isMicrophoneEnabled) {
          // Microphone is still ON, just paused - keep them as dominant speaker
          return;
        }
        
        // Clear any pending timeout
        if (clearSpeakerTimeoutRef.current) {
          clearTimeout(clearSpeakerTimeoutRef.current);
          clearSpeakerTimeoutRef.current = null;
        }
        
        setActiveSpeaker(null);
      }
    };

    // Check audio levels every 200ms for responsive speaker switching
    const interval = setInterval(checkAudioLevels, 200);
    
    return () => clearInterval(interval);
  }, [activeSpeaker, room]);

  // Determine layout based on participants and current user role
  useEffect(() => {
    if (!localParticipant) {
      return;
    }

    // Skip if we've already processed this exact set of participants
    if (processedKeys.has(participantsKey)) {
      return;
    }

    // Small delay to ensure all participants are properly connected
    const timeoutId = setTimeout(() => {
      // Extract Swamiji/Speaker participants from metadata (swamijis, speakers, and org admins should be displayed)
      const swamijis = participants.filter(p => {
        try {
          const metadata = p.metadata ? JSON.parse(p.metadata) : {};
          // Show swamiji, speaker, and organization_admin/org_admin roles prominently
          const isSwamiji = metadata.role === 'swamiji' || metadata.role === 'speaker' || metadata.role === 'organization_admin' || metadata.role === 'org_admin';
          return isSwamiji;
        } catch (e) {
          return false;
        }
      });

      const swamijiIds = swamijis.map(s => s.identity);
      setSwamijiIdentities(swamijiIds);
      swamijiIdentitiesRef.current = swamijiIds;

      // Layout logic
      let newLayoutType: LayoutType = 'grid';
      let newDominantParticipant: string | null = null;
      
      if (isCurrentUserOrgAdmin) {
        // Org admins see carousel layout showing all participants
        newLayoutType = 'carousel';
        
        // IMPORTANT: Set dominant participant for org admin too!
        // This allows the carousel layout to dynamically show the active speaker as main video
        if (activeSpeaker) {
          const activeSpeakerParticipant = participants.find(p => p.identity === activeSpeaker);
          if (activeSpeakerParticipant?.isMicrophoneEnabled) {
            const isActiveSpeakerSwamji = swamijiIds.includes(activeSpeaker);
            const speakerRole = isActiveSpeakerSwamji ? 'swamiji' : 'participant';
            newDominantParticipant = activeSpeaker;
            setDominantParticipantRole(speakerRole);
          } else {
            // Active speaker muted - try next participant with mic
            const anyParticipantWithMic = participants.find(p => p.isMicrophoneEnabled && p.identity !== activeSpeaker);
            if (anyParticipantWithMic) {
              const isSwamji = swamijiIds.includes(anyParticipantWithMic.identity);
              const role = isSwamji ? 'swamiji' : 'participant';
              newDominantParticipant = anyParticipantWithMic.identity;
              setDominantParticipantRole(role);
            } else {
              // Default to first swamiji if available
              if (swamijis.length > 0) {
                newDominantParticipant = swamijis[0].identity;
                setDominantParticipantRole('swamiji');
              } else {
                newDominantParticipant = null;
              }
            }
          }
        } else if (swamijis.length > 0) {
          // No active speaker, default to first swamiji
          newDominantParticipant = swamijis[0].identity;
          setDominantParticipantRole('swamiji');
        } else {
          newDominantParticipant = null;
        }
      } else if (isCurrentUserSwamiji) {
        // Swamiji always sees collab layout when multiple swamijis are present
        if (swamijis.length > 1) {
          newLayoutType = 'collab';
          
          // For collab layout, set the dominant participant to the active speaker (if any)
          if (activeSpeaker) {
            const activeSpeakerParticipant = participants.find(p => p.identity === activeSpeaker);
            if (activeSpeakerParticipant?.isMicrophoneEnabled) {
              const isActiveSpeakerSwamji = swamijiIds.includes(activeSpeaker);
              const speakerRole = isActiveSpeakerSwamji ? 'swamiji' : 'participant';
              newDominantParticipant = activeSpeaker;
              setDominantParticipantRole(speakerRole);
            } else {
              // Active speaker muted - try next participant with mic
              const anyParticipantWithMic = participants.find(p => p.isMicrophoneEnabled && p.identity !== activeSpeaker);
              if (anyParticipantWithMic) {
                const isSwamji = swamijiIds.includes(anyParticipantWithMic.identity);
                const role = isSwamji ? 'swamiji' : 'participant';
                newDominantParticipant = anyParticipantWithMic.identity;
                setDominantParticipantRole(role);
              } else {
                // Default to first swamiji
                newDominantParticipant = swamijis[0]?.identity || null;
                setDominantParticipantRole('swamiji');
              }
            }
          } else {
            // No active speaker, default to first swamiji
            newDominantParticipant = swamijis[0]?.identity || null;
            setDominantParticipantRole('swamiji');
          }
        } else if (participants.length > 1) {
          // Single swamiji with other participants - show carousel layout
          newLayoutType = 'carousel';
        } else {
          // Swamiji alone
          newLayoutType = 'grid';
        }
      } else {
        // Non-Swamiji users (org admins, super admins, facilitators, seekers)
        if (swamijis.length === 0) {
          // No Swamijis → grid for now, but show carousel layout if multiple participants
          if (participants.length > 1) {
            newLayoutType = 'carousel';
          } else {
            newLayoutType = 'grid';
          }
          newDominantParticipant = null;
        } else {
          // Swamijis present - show carousel layout for all users (including super admin, admins, etc.)
          // This ensures pin and crown features are visible to everyone
          newLayoutType = 'carousel';
        }
      }

      setLayoutType(newLayoutType);
      setDominantParticipantIdentity(newDominantParticipant);
    }, 100); // Reduced delay for faster layout switching when participants join

    return () => clearTimeout(timeoutId);
  }, [participantsKey, localParticipant, isCurrentUserSwamiji, isCurrentUserOrgAdmin, processedKeys, activeSpeaker, participants]);

  return {
    layoutType,
    dominantParticipantIdentity,
    swamijiIdentities,
    isCurrentUserSwamiji,
    dominantParticipantRole,
    isCurrentUserOrgAdmin,
  };
}
