import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrackToggle,
  useMaybeRoomContext,
  useLocalParticipant,
} from '@livekit/components-react';
import { Track } from 'livekit-client';
import { Users, Hand, ChevronUp, DoorOpen, Link2, Wrench, BookOpen, HelpCircle, BarChart3, Maximize2, Minimize2, Mic, MicOff, Video, VideoOff } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useMediaDeviceSelect } from '@livekit/components-react';
import { useHandRaiseContext } from '@/contexts/HandRaiseContext';
import { VachanasModal } from '@/components/vachanas/VachanasModal';
import { SanatanaModal } from '@/components/sanatana/SanatanaModal';
import AnubhavaMandapaLogo from '@/assets/AnubhavaMandapa_Logo.svg';
import VachanasLotusIcon from '@/assets/VachanasLotus.svg';

// Version identifier for production debugging (format: vYYYY-MM-DD)
const VERSION = 'v2026-03-03';

interface CustomControlBarProps {
  onToggleParticipants: () => void;
  participantsPanelOpen: boolean;
  onToggleFullscreen?: () => void;
  isFullscreen?: boolean;
  sidebarHidden?: boolean;
  onToggleSidebar?: () => void;  // Fixed typo from onTogleSidebar
  roomId?: string;
  userRole?: string; // Pass role explicitly to avoid metadata sync delays
}

export const CustomControlBar = React.memo<CustomControlBarProps>(({ onToggleParticipants, participantsPanelOpen, onToggleFullscreen, isFullscreen = false, sidebarHidden = false, onToggleSidebar, roomId, userRole: userRoleProp }) => {
  const navigate = useNavigate();
  const room = useMaybeRoomContext();
  const { localParticipant } = useLocalParticipant();
  const [lastSpeakingToast, setLastSpeakingToast] = React.useState(0);
  const [showExitDialog, setShowExitDialog] = React.useState(false);
  const [vachanasModalOpen, setVachanasModalOpen] = React.useState(false);
  const [sanatanaModalOpen, setSanatanaModalOpen] = React.useState(false);
  const [isSpeakerAllowed, setIsSpeakerAllowed] = React.useState(false);
  const [isAdminMuted, setIsAdminMuted] = React.useState(false);
  const [isVideoCameraAllowed, setIsVideoCameraAllowed] = React.useState(false);
  const [isVideoDisabledByAdmin, setIsVideoDisabledByAdmin] = React.useState(false);
  const [micStateUpdateTrigger, setMicStateUpdateTrigger] = React.useState(0); // Force carousel re-render on mic state change
  const { toast } = useToast();
  const { raiseHand, lowerHand, isHandRaised, connectionHealthy } = useHandRaiseContext();
  const lastIdentityRef = React.useRef<string | undefined>(undefined); // Track identity changes (reconnection detection)
  const [handRaiseLoading, setHandRaiseLoading] = React.useState(false);
  const [connectionError, setConnectionError] = React.useState<string | null>(null);

  // Detect session identity changes (user reconnected with new identity)
  React.useEffect(() => {
    const currentIdentity = localParticipant?.identity;
    
    if (lastIdentityRef.current && lastIdentityRef.current !== currentIdentity) {
      console.warn(`[CustomControlBar] Session identity changed: ${lastIdentityRef.current} → ${currentIdentity}`);
      
      // Reset all local state for new session
      setIsSpeakerAllowed(false);
      setIsAdminMuted(false);
      setIsVideoCameraAllowed(false);
      setIsVideoDisabledByAdmin(false);
      
      // Clear metadata for old identity
      if (localParticipant) {
        try {
          let existingMetadata: unknown = {};
          try {
            existingMetadata = localParticipant.metadata ? JSON.parse(localParticipant.metadata) : {};
          } catch (e) {
            existingMetadata = {};
          }

          const existingMetadataObj = (existingMetadata && typeof existingMetadata === 'object') ? (existingMetadata as Record<string, unknown>) : {};

          const freshMetadata = {
            ...existingMetadataObj,
            handRaised: false,
            handRaisedAt: undefined,
            sessionStart: Date.now(),
          } as Record<string, unknown>;
          
          localParticipant.setMetadata(JSON.stringify(freshMetadata)).catch((e) => {
            console.warn('[CustomControlBar] Failed to reset metadata on identity change:', e);
          });
        } catch (e) {
          console.warn('[CustomControlBar] Error resetting metadata on identity change:', e);
        }
      }
      
      toast({
        title: "Session Renewed",
        description: "Your connection has been refreshed",
        duration: 3000,
      });
    }
    
    lastIdentityRef.current = currentIdentity;
  }, [localParticipant?.identity, toast]);

  // Check browser compatibility for media devices
  const isMediaDevicesSupported = React.useMemo(() => {
    return !!(navigator && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }, []);

  // Detect if current user is a seeker/devotee (early check to avoid device selection for them)
  const isSeekerUser = React.useMemo(() => {
    if (!localParticipant) return false;
    try {
      const metadata = localParticipant.metadata ? JSON.parse(localParticipant.metadata) : {};
      const userRole = metadata.role;
      const normalizedRole = (userRole as string)?.toLowerCase?.()?.trim?.() || '';
      return normalizedRole === 'seeker' || normalizedRole === 'devotee';
    } catch (e) {
      return false;
    }
  }, [localParticipant]);

  // Call hooks unconditionally; guard usage by `isMediaDevicesSupported` and `isSeekerUser` at runtime
  // NOTE: useMediaDeviceSelect calls getUserMedia which can trigger media permission requests
  // For seekers/devotees, we skip using these results to prevent unwanted media access
  const audioResult = useMediaDeviceSelect({ kind: 'audioinput' });
  const videoResult = useMediaDeviceSelect({ kind: 'videoinput' });

  let audioInputDevices = (isSeekerUser ? [] : (audioResult?.devices ?? []));
  let activeAudioInputId = (isSeekerUser ? '' : (audioResult?.activeDeviceId ?? ''));
  const setActiveAudioInput: (id: string) => void = (isSeekerUser ? (() => {}) : (audioResult?.setActiveMediaDevice as ((id: string) => void) | undefined) ?? (() => {}));

  let videoInputDevicesSafe = (isSeekerUser ? [] : (videoResult?.devices ?? []));
  let activeVideoInputIdSafe = (isSeekerUser ? '' : (videoResult?.activeDeviceId ?? ''));
  const setActiveVideoInputSafe: (id: string) => void = (isSeekerUser ? (() => {}) : (videoResult?.setActiveMediaDevice as ((id: string) => void) | undefined) ?? (() => {}));

  if (!isMediaDevicesSupported) {
    audioInputDevices = [];
    videoInputDevicesSafe = [];
    activeAudioInputId = '';
    activeVideoInputIdSafe = '';
    console.warn('MediaDevices API not supported in this browser');
  }

  // Get current hand raised state from store
  const handRaised = React.useMemo(() => {
    return localParticipant ? isHandRaised(localParticipant.identity) : false;
  }, [localParticipant, isHandRaised]);

  // Listen for data channel control requests
  React.useEffect(() => {
    if (!room || !localParticipant) return;
    
    const handleDataReceived = (payload: Uint8Array) => {
      try {
        const decoder = new TextDecoder();
        const data = JSON.parse(decoder.decode(payload));
        
        console.log('[CustomControlBar] DATA MESSAGE RECEIVED - type:', data.type, 'targetIdentity:', data.targetIdentity, 'myIdentity:', localParticipant.identity);
        
        // Host notifications for hand raise are handled by RaisedHandsIndicator
        // (watches HandRaiseContext state updated via data channel, includes queue position)
        
        // Handle devotee mic enable request - grant permission and enable mic
        if (data.type === 'enable_devotee_mic' && data.targetIdentity === localParticipant.identity) {
          console.log('[CustomControlBar] RECEIVED enable_devotee_mic for:', localParticipant.identity);
          
          // Set permission flag - user can now toggle their own mic
          setIsSpeakerAllowed(true);
          setIsAdminMuted(false); // Clear any admin mute flag
          
          // Auto-lower handled by store via grant_permissions message
          
          // DO NOT auto-enable microphone - just grant permission
          // User should toggle it themselves
          
          console.log('[CustomControlBar] Microphone permission granted for:', localParticipant.identity);
          toast({
            title: "✅ Microphone Permission Granted",
            description: "You can now toggle your microphone on/off as needed.",
            duration: 5000,
          });
        }

        // Handle admin mute/unmute request - revokes ALL microphone permission
        if (data.type === 'admin_mute_participant' && data.targetIdentity === localParticipant.identity) {
          if (data.mute) {
            // Admin revoked mic permission - disable and prevent unmuting
            setIsAdminMuted(true);
            setIsSpeakerAllowed(false); // Revoke permission
            localParticipant.setMicrophoneEnabled(false);
            console.log('[CustomControlBar] Admin revoked mic permission for:', localParticipant.identity);
            toast({
              title: "🔕 Microphone Permission Revoked",
              description: "Your microphone has been disabled. You cannot unmute yourself.",
              duration: 5000,
            });
          } else {
            // Admin re-granted mic permission
            setIsAdminMuted(false);
            setIsSpeakerAllowed(true);
            console.log('[CustomControlBar] Admin re-granted mic permission for:', localParticipant.identity);
            toast({
              title: "🎤 Microphone Permission Granted",
              description: "You can now toggle your microphone",
              duration: 5000,
            });
          }
        }
        
        // Handle mute request
        if (data.type === 'mute_request' && data.targetIdentity === localParticipant.identity) {
          localParticipant.setMicrophoneEnabled(false);
          toast({
            title: "Muted by Host",
            description: "You have been muted by the session host",
          });
        }
        
        // Handle video disable request
        if (data.type === 'video_disable_request' && data.targetIdentity === localParticipant.identity) {
          localParticipant.setCameraEnabled(false);
          setIsVideoDisabledByAdmin(true);
          toast({
            title: "Video Disabled by Host",
            description: "Your video has been disabled by the session host",
          });
        }
        
        // Handle admin enable video request - grant permission and enable camera
        if (data.type === 'enable_devotee_video' && data.targetIdentity === localParticipant.identity) {
          console.log('[CustomControlBar] RECEIVED enable_devotee_video for:', localParticipant.identity);
          
          // Set permission flag - user can now toggle their own camera
          setIsVideoCameraAllowed(true);
          setIsVideoDisabledByAdmin(false);
          
          // Auto-lower handled by store via grant_permissions message
          
          // DO NOT auto-enable camera - just grant permission
          // User should toggle it themselves
          
          console.log('[CustomControlBar] Camera permission granted for:', localParticipant.identity);
          toast({
            title: "✅ Camera Permission Granted",
            description: "You can now toggle your camera on/off as needed.",
            duration: 5000,
          });
        }
        
        // Handle admin mute/unmute video
        if (data.type === 'admin_video_toggle' && data.targetIdentity === localParticipant.identity) {
          if (data.disable) {
            setIsVideoDisabledByAdmin(true);
            setIsVideoCameraAllowed(false);
            localParticipant.setCameraEnabled(false);
            toast({
              title: "📹 Camera Disabled",
              description: "Your camera has been disabled by the admin",
              duration: 5000,
            });
          } else {
            setIsVideoDisabledByAdmin(false);
            setIsVideoCameraAllowed(true);
            toast({
              title: "📹 Camera Enabled",
              description: "Your camera is now enabled. You can turn it on.",
              duration: 5000,
            });
          }
        }
      } catch (e) {
        // Silently handle data parsing errors
      }
    };
    
    room.on('dataReceived', handleDataReceived);
    
    return () => {
      room.off('dataReceived', handleDataReceived);
    };
  }, [room, localParticipant, toast]);

  const toggleHandRaised = React.useCallback(async () => {
    if (!localParticipant) {
      console.error(`[CustomControlBar] [${VERSION}] toggleHandRaised: No local participant available`);
      return;
    }

    if (!connectionHealthy) {
      setConnectionError('Connection is unstable. Cannot raise hand.');
      console.warn(`[CustomControlBar] [${VERSION}] Hand raise blocked: Connection unhealthy`);
      toast({
        title: "Connection Issue",
        description: "Your connection is unstable. Please wait...",
        duration: 5000,
      });
      return;
    }

    const currentHandRaised = isHandRaised(localParticipant.identity);
    console.log(`[CustomControlBar] [${VERSION}] ===== TOGGLE HAND RAISE INITIATED =====`);
    console.log(`[CustomControlBar] [${VERSION}] LOCAL PARTICIPANT INFO:`, {
      participantIdentity: localParticipant.identity,
      participantName: localParticipant.name,
      currentState: currentHandRaised,
      participantIdentityValid: !!localParticipant.identity && localParticipant.identity.length > 0,
      participantNameValid: !!localParticipant.name && localParticipant.name.length > 0,
    });

    setHandRaiseLoading(true);
    setConnectionError(null);
    
    try {
      if (currentHandRaised) {
        console.log(`[CustomControlBar] [${VERSION}] LOWERING HAND for:`, {
          participantIdentity: localParticipant.identity,
        });
        await lowerHand(localParticipant.identity);
        console.log(`[CustomControlBar] [${VERSION}] ✅ Hand lowered successfully`);
      } else {
        console.log(`[CustomControlBar] [${VERSION}] RAISING HAND for:`, {
          participantIdentity: localParticipant.identity,
          participantName: localParticipant.name || 'Unknown',
        });
        await raiseHand(localParticipant.identity, localParticipant.name || 'Unknown');
        console.log(`[CustomControlBar] [${VERSION}] ✅ Hand raised successfully`);
      }
    } catch (error) {
      console.error(`[CustomControlBar] [${VERSION}] ❌ Error toggling hand raise:`, {
        error,
        errorMessage: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : 'No stack trace',
        currentState: currentHandRaised,
        participantIdentity: localParticipant.identity,
      });
      toast({
        title: `Failed to ${currentHandRaised ? 'lower' : 'raise'} hand`,
        description: 'Please check your connection and try again',
        variant: 'destructive',
        duration: 5000,
      });
    } finally {
      setHandRaiseLoading(false);
    }
  }, [localParticipant, isHandRaised, raiseHand, lowerHand, toast]);

  // Speaking detection for raised hand
  React.useEffect(() => {
    if (!localParticipant || !handRaised) return;
    
    const checkSpeaking = () => {
      const isMicEnabled = localParticipant.isMicrophoneEnabled;
      const now = Date.now();
      
      // Show toast if mic is enabled and hand is raised
      if (isMicEnabled && handRaised && (now - lastSpeakingToast) > 30000) {
        setLastSpeakingToast(now);
        toast({
          title: "Are you done speaking?",
          description: "Don't forget to lower your hand",
          duration: 5000,
          action: (
            <Button size="sm" onClick={toggleHandRaised}>
              Lower Hand
            </Button>
          ),
        });
      }
    };
    
    // Check every 20 seconds while hand is raised and mic is on
    const interval = setInterval(checkSpeaking, 20000);
    
    return () => clearInterval(interval);
  }, [handRaised, localParticipant, localParticipant?.isMicrophoneEnabled, lastSpeakingToast, toggleHandRaised, toast, connectionHealthy, handRaiseLoading]);

  const handleLogoBranding = () => {
    // Clicking the logo navigates to dashboard and disconnects from session
    if (room) {
      room.disconnect();
    }
    navigate('/');
  };

  const handleDisconnect = () => {
    setShowExitDialog(true);
  };

  const confirmDisconnect = () => {
    if (room) {
      room.disconnect();
    }
    setShowExitDialog(false);
  };

  // Check if local participant is host/swamiji
  // Determine if user is a seeker role
  const isSeekerRole = React.useMemo(() => {
    // Use prop first (most reliable)
    if (userRoleProp) {
      const result = userRoleProp === 'seeker' || userRoleProp === 'devotee';
      console.log('[CustomControlBar] isSeekerRole check (from prop):', { userRoleProp, result });
      return result;
    }

    // Fallback to metadata (in case prop is not available)
    if (!localParticipant) return false;
    try {
      const metadata = localParticipant.metadata ? JSON.parse(localParticipant.metadata) : {};
      const userRole = metadata.role;
      // Only show raise hand button for explicit seeker/devotee roles
      // Do NOT default unknown roles to seeker
      const result = userRole === 'seeker' || userRole === 'devotee';
      console.log('[CustomControlBar] isSeekerRole check (from metadata):', { userRole, result, metadata });
      return result;
    } catch (e) {
      console.error('[CustomControlBar] Error parsing metadata for isSeekerRole:', e);
      return false;
    }
  }, [localParticipant, userRoleProp]);

  const isHost = React.useMemo(() => {
    if (!localParticipant) return false;
    try {
      const metadata = localParticipant.metadata ? JSON.parse(localParticipant.metadata) : {};
      return metadata.role === 'host' || metadata.role === 'swami' || metadata.role === 'swamiji' || metadata.role === 'organization_admin' || metadata.role === 'org_admin';
    } catch (e) {
      return false;
    }
  }, [localParticipant]);

  // Fallback: Ensure seekers/devotees have mic/camera disabled on connection
  // This is a backup to the AudioVideoDisabler component in LiveKitRoom
  React.useEffect(() => {
    if (!localParticipant) {
      console.log('[CustomControlBar] Fallback effect: No localParticipant yet');
      return;
    }
    
    try {
      const metadata = localParticipant.metadata ? JSON.parse(localParticipant.metadata) : {};
      const userRole = metadata.role;
      const normalizedRole = (userRole as string)?.toLowerCase?.()?.trim?.() || '';
      const isSeeker = normalizedRole === 'seeker' || normalizedRole === 'devotee';
      
      const isMicEnabled = localParticipant.isMicrophoneEnabled;
      const isCameraEnabled = localParticipant.isCameraEnabled;
      
      console.log('[CustomControlBar] Fallback effect running (metadata changed):', { normalizedRole, isSeeker, isMicrophoneEnabled: isMicEnabled, isCameraEnabled, timestamp: new Date().toISOString() });
      
      if (isSeeker) {
        console.log('[CustomControlBar] Detected seeker/devotee role in fallback, ensuring media is disabled:', normalizedRole);
        // Force disable both microphone and camera - but only if they're enabled
        // This prevents unnecessary calls and potential loops
        if (isMicEnabled) {
          console.log('[CustomControlBar] Fallback: Disabling microphone for seeker/devotee');
          localParticipant.setMicrophoneEnabled(false).catch((e) => {
            console.error('[CustomControlBar] Failed to disable microphone:', e);
          });
        }
        if (isCameraEnabled) {
          console.log('[CustomControlBar] Fallback: Disabling camera for seeker/devotee');
          localParticipant.setCameraEnabled(false).catch((e) => {
            console.error('[CustomControlBar] Failed to disable camera:', e);
          });
        }
      } else {
        console.log('[CustomControlBar] Not a seeker/devotee - skipping fallback disable');
      }
    } catch (e) {
      console.error('[CustomControlBar] Error in fallback effect:', e);
    }
  }, [localParticipant?.metadata]);

  // Determine if mic should be disabled: ONLY seeker/devotee without admin permission
  // Seekers CANNOT unmute at all unless admin explicitly grants permission (even without hand raise)
  // Also prevent unmuting if admin has muted them
  const isMicDisabled = React.useMemo(() => {
    if (!localParticipant) {
      console.log('[CustomControlBar.isMicDisabled] No localParticipant');
      return true; // Default to disabled until we know the role
    }
    
    // If admin muted, mic is disabled
    if (isAdminMuted) {
      console.log('[CustomControlBar.isMicDisabled] Admin muted');
      return true;
    }
    
    try {
      const metadata = localParticipant.metadata ? JSON.parse(localParticipant.metadata) : {};
      const userRole = metadata.role;
      
      // If role is not loaded yet, default to disabled for safety
      if (!userRole || userRole === '') {
        console.log('[CustomControlBar.isMicDisabled] Role not loaded yet, defaulting to disabled');
        return true;
      }
      
      // Normalize role for comparison - handle any whitespace or case issues
      const normalizedRole = (userRole as string)?.toLowerCase?.()?.trim?.() || '';
      
      // ONLY apply restriction to seekers/devotees
      // All other roles (speaker, swamiji, admin, organization_admin, host) can unmute freely
      const isSeeker = normalizedRole === 'seeker' || normalizedRole === 'devotee';
      
      if (!isSeeker) {
        // Not a seeker - allow mic toggle for all other roles
        console.log('[CustomControlBar.isMicDisabled] Not seeker, role:', normalizedRole, '-> false');
        return false;
      }
      
      // Seeker: ALWAYS disable mic unless admin has explicitly allowed them
      // They cannot unmute by raising hand alone - must have admin permission
      const disabled = !isSpeakerAllowed;
      console.log('[CustomControlBar.isMicDisabled] Seeker detected:', { normalizedRole, disabled, isSpeakerAllowed });
      return disabled;
    } catch (e) {
      console.error('[CustomControlBar.isMicDisabled] Error parsing metadata:', e);
      return true; // Default to disabled on error
    }
  }, [localParticipant, localParticipant?.metadata, isSpeakerAllowed, isAdminMuted]);

  // Handle mic toggle with permission check
  const handleMicToggle = React.useCallback(() => {
    console.log('[CustomControlBar] Mic toggle clicked - isMicDisabled:', isMicDisabled, 'isAdminMuted:', isAdminMuted);
    
    if (isMicDisabled) {
      if (isAdminMuted) {
        console.log('[CustomControlBar] Mic toggle: Admin has muted user');
        toast({
          title: "🔕 Muted by Admin",
          description: "You cannot unmute yourself. Wait for admin to unmute you.",
          variant: "destructive",
          duration: 3000,
        });
      } else {
        console.log('[CustomControlBar] Mic toggle: User is seeker without permission');
        toast({
          title: "🔕 Mic Disabled",
          description: "You need admin permission to unmute. Raise your hand and wait for approval.",
          variant: "destructive",
          duration: 3000,
        });
      }
      return;
    }

    console.log('[CustomControlBar] Mic toggle: User allowed to toggle');
    // User has permission - allow them to toggle freely
    if (localParticipant) {
      const newState = !localParticipant.isMicrophoneEnabled;
      console.log('[CustomControlBar] Mic toggle: Setting microphone to', newState);
      localParticipant.setMicrophoneEnabled(newState);
    }
  }, [isMicDisabled, localParticipant, isAdminMuted, toast]);

  // Determine if camera should be disabled: ONLY seeker/devotee without admin permission or admin disabled it
  // Similar to isMicDisabled but for video camera
  const isVideoDisabled = React.useMemo(() => {
    if (!localParticipant) {
      console.log('[CustomControlBar.isVideoDisabled] No localParticipant');
      return true; // Default to disabled until we know the role
    }
    
    // If admin disabled video, camera is disabled
    if (isVideoDisabledByAdmin) {
      console.log('[CustomControlBar.isVideoDisabled] Admin disabled');
      return true;
    }
    
    try {
      const metadata = localParticipant.metadata ? JSON.parse(localParticipant.metadata) : {};
      const userRole = metadata.role;
      
      // If role is not loaded yet, default to disabled for safety
      if (!userRole || userRole === '') {
        console.log('[CustomControlBar.isVideoDisabled] Role not loaded yet, defaulting to disabled');
        return true;
      }
      
      // Normalize role for comparison - handle any whitespace or case issues
      const normalizedRole = (userRole as string)?.toLowerCase?.()?.trim?.() || '';
      
      // ONLY apply restriction to seekers/devotees
      // All other roles (speaker, swamiji, admin, organization_admin, host) can toggle camera freely
      const isSeeker = normalizedRole === 'seeker' || normalizedRole === 'devotee';
      
      if (!isSeeker) {
        // Not a seeker - allow camera toggle for all other roles
        console.log('[CustomControlBar.isVideoDisabled] Not seeker, role:', normalizedRole, '-> false');
        return false;
      }
      
      // Seeker: ALWAYS disable camera unless admin has explicitly allowed them
      const disabled = !isVideoCameraAllowed;
      console.log('[CustomControlBar.isVideoDisabled] Seeker detected:', { normalizedRole, disabled, isVideoCameraAllowed });
      return disabled;
    } catch (e) {
      console.error('[CustomControlBar.isVideoDisabled] Error parsing metadata:', e);
      return true; // Default to disabled on error
    }
  }, [localParticipant, localParticipant?.metadata, isVideoCameraAllowed, isVideoDisabledByAdmin]);

  // Handle video toggle with permission check
  const handleVideoToggle = React.useCallback(() => {
    console.log('[CustomControlBar] Video toggle clicked - isVideoDisabled:', isVideoDisabled, 'isVideoDisabledByAdmin:', isVideoDisabledByAdmin);
    
    if (isVideoDisabled) {
      if (isVideoDisabledByAdmin) {
        console.log('[CustomControlBar] Video toggle: Admin has disabled video');
        toast({
          title: "📹 Camera Disabled",
          description: "Your camera has been disabled by admin. Wait for permission to enable it.",
          variant: "destructive",
          duration: 3000,
        });
      } else {
        console.log('[CustomControlBar] Video toggle: User is seeker without permission');
        toast({
          title: "📹 Camera Disabled",
          description: "You need admin permission to use camera. Raise your hand and wait for approval.",
          variant: "destructive",
          duration: 3000,
        });
      }
      return;
    }

    console.log('[CustomControlBar] Video toggle: User allowed to toggle');
    // Allow toggle for: non-seekers, or seekers allowed by admin
    if (localParticipant) {
      const newState = !localParticipant.isCameraEnabled;
      console.log('[CustomControlBar] Video toggle: Setting camera to', newState);
      localParticipant.setCameraEnabled(newState);
    }
  }, [isVideoDisabled, localParticipant, isVideoDisabledByAdmin, toast]);

  return (
    <>
      <AlertDialog open={showExitDialog} onOpenChange={setShowExitDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Exit Meeting?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to leave this session? You can rejoin anytime if the session is still active.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay in Meeting</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDisconnect} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Exit Meeting
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="lk-control-bar justify-between">
        {/* Left: Branding */}
        <button
          onClick={handleLogoBranding}
          className="flex items-center gap-2 hover:opacity-80 transition-opacity cursor-pointer focus:outline-none"
          title="Click logo to go to dashboard"
          aria-label="Go to dashboard"
        >
          <img src={AnubhavaMandapaLogo} alt="Anubhava Mantapa" className="h-8 w-8" />
          <span className="text-sm font-semibold text-foreground hidden sm:inline">Anubhava Mantapa</span>
        </button>

        {/* Center: Media Controls */}
        <div className="flex items-center gap-1">
          <div className="lk-control-pair">
            <div className="relative">
              {/* Custom Mic Toggle with Permission Check */}
              <button
                onClick={handleMicToggle}
                className={`lk-button ${
                  localParticipant?.isMicrophoneEnabled ? '' : 'lk-button-active'
                } ${isMicDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                title={
                  isMicDisabled
                    ? 'Mic disabled - wait for admin permission'
                    : localParticipant?.isMicrophoneEnabled
                    ? 'Mute microphone'
                    : 'Unmute microphone'
                }
                disabled={isMicDisabled}
              >
                {localParticipant?.isMicrophoneEnabled ? (
                  <Mic className="h-5 w-5" />
                ) : (
                  <MicOff className="h-5 w-5 text-red-500" />
                )}
              </button>
              {isMicDisabled && (
                <div
                  className="absolute inset-0 rounded cursor-not-allowed pointer-events-none"
                  title="Raise your hand first, then wait for admin permission to unmute"
                />
              )}
            </div>
            {isMediaDevicesSupported && !isMicDisabled && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="lk-button lk-device-trigger"
                    title="Select microphone"
                    aria-label="Select microphone"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" side="top" className="w-[min(92vw,24rem)] max-h-72 overflow-y-auto">
                  {audioInputDevices && audioInputDevices.length > 0 ? (
                    audioInputDevices.map((device) => {
                      const fallbackLabel = `Microphone ${device.deviceId.substring(0, 8)}`;
                      const fullLabel = device.label || fallbackLabel;
                      return (
                        <DropdownMenuItem
                          key={device.deviceId}
                          onClick={() => setActiveAudioInput(device.deviceId)}
                          className={`${activeAudioInputId === device.deviceId ? 'bg-accent' : ''} whitespace-normal break-words leading-snug py-2`}
                          title={fullLabel}
                        >
                          {fullLabel}
                        </DropdownMenuItem>
                      );
                    })
                  ) : (
                    <DropdownMenuItem disabled>
                      No microphones found
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          <div className="relative">
            {/* Camera icon only: hide inline camera device options to keep control bar compact */}
            <button
              onClick={handleVideoToggle}
              className={`lk-button ${
                localParticipant?.isCameraEnabled ? '' : 'lk-button-active'
              } ${isVideoDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
              title={
                isVideoDisabled
                  ? 'Camera disabled - wait for admin permission'
                  : localParticipant?.isCameraEnabled
                  ? 'Turn off camera'
                  : 'Turn on camera'
              }
              disabled={isVideoDisabled}
            >
              {localParticipant?.isCameraEnabled ? (
                <Video className="h-5 w-5" />
              ) : (
                <VideoOff className="h-5 w-5 text-red-500" />
              )}
            </button>
            {isVideoDisabled && (
              <div
                className="absolute inset-0 rounded cursor-not-allowed pointer-events-none"
                title="Raise your hand first, then wait for admin permission to use camera"
              />
            )}
          </div>

          {isSeekerRole && (
            <div className="flex items-center gap-2">
              <button
                onClick={toggleHandRaised}
                disabled={!connectionHealthy || handRaiseLoading}
                className={`lk-button ${handRaised ? 'lk-button-active' : ''} ${!connectionHealthy || handRaiseLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                title={!connectionHealthy ? "Waiting for connection..." : handRaised ? "Lower hand" : "Raise hand"}
              >
                <Hand className={`h-5 w-5 ${handRaised && connectionHealthy ? 'animate-bounce' : ''}`} />
                {handRaiseLoading && <span className="ml-1 text-xs">...</span>}
              </button>
              {!connectionHealthy && (
                <span className="text-xs text-yellow-600 dark:text-yellow-400 whitespace-nowrap">
                  Connecting...
                </span>
              )}
            </div>
          )}
          
          <button
            onClick={() => {
              // When entering fullscreen (hiding sidebar), open participants panel
              if (!sidebarHidden) {
                // Entering fullscreen - open participants if not already open
                if (!participantsPanelOpen) {
                  onToggleParticipants?.();
                }
              } else {
                // Exiting fullscreen - open participants if not already open
                if (!participantsPanelOpen) {
                  onToggleParticipants?.();
                }
              }
              onToggleSidebar?.();
            }}
            className={`lk-button ${sidebarHidden ? 'lk-button-active' : ''}`}
            title={sidebarHidden ? "Exit Full Screen" : "Full Screen (Swamiji only)"}
          >
            {sidebarHidden ? (
              <Minimize2 className="h-5 w-5" />
            ) : (
              <Maximize2 className="h-5 w-5" />
            )}
          </button>
          
          
          <button
            onClick={handleDisconnect}
            className="lk-button lk-button-destructive"
            title="Exit meeting"
          >
            <DoorOpen className="h-5 w-5" />
            <span className="ml-2 font-medium hidden sm:inline">Exit Meeting</span>
          </button>
        </div>

        {/* Right: Wisdom Buttons + Tools Dropdown */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setSanatanaModalOpen(true)}
            className="lk-button"
            title="Sanatana Wisdom"
          >
            <BookOpen className="h-5 w-5 text-amber-500" />
            <span className="ml-2 font-medium hidden sm:inline">Sanatana</span>
          </button>

          {/* Vachanas Separate Button */}
          <button
            onClick={() => setVachanasModalOpen(true)}
            className="lk-button"
            title="Vachanas AI"
          >
            <img 
              src={VachanasLotusIcon} 
              alt="Vachanas" 
              className="h-5 w-5 object-contain"
            />
            <span className="ml-2 font-medium hidden sm:inline">Vachanas</span>
          </button>

          {/* Tools Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="lk-button" title="Tools">
                <Wrench className="h-5 w-5" />
                <span className="ml-2 font-medium hidden sm:inline">Tools</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="w-56">
              <DropdownMenuItem onClick={() => toast({ title: "Coming Soon", description: "Ask Swamiji feature is under development" })}>
                <HelpCircle className="h-4 w-4 mr-2" />
                Ask Swamiji
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => toast({ title: "Coming Soon", description: "Polling feature is under development" })}>
                <BarChart3 className="h-4 w-4 mr-2" />
                Polling
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {roomId && (
                <DropdownMenuItem onClick={() => {
                  const link = `${window.location.origin}/join/${roomId}`;
                  navigator.clipboard.writeText(link);
                  toast({
                    title: "Link Copied",
                    description: "Shareable event link copied to clipboard. Recipients will be guided to login/signup and then join the event.",
                  });
                }}>
                  <Link2 className="h-4 w-4 mr-2" />
                  Copy Event Link
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <SanatanaModal open={sanatanaModalOpen} onOpenChange={setSanatanaModalOpen} />
      <VachanasModal open={vachanasModalOpen} onOpenChange={setVachanasModalOpen} />
    </>
  );
});

CustomControlBar.displayName = 'CustomControlBar';
