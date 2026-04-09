import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useSessionStateRestoration } from '@/hooks/useSessionStateRestoration';
import LiveKitRoomComponent from '@/components/video/LiveKitRoom';
import SessionDetails from '@/components/video/SessionDetails';

const debugLog = (...args: unknown[]) => {
  console.log(...args);
};

export default function Session() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [token, setToken] = useState('');
  const [serverUrl, setServerUrl] = useState('');
  const [hasJoined, setHasJoined] = useState(false);
  const [sessionEndTime, setSessionEndTime] = useState<Date | null>(null);
  const [livekitRoomId, setLivekitRoomId] = useState<string>('');
  const [sessionDbId, setSessionDbId] = useState<string>('');
  const initializationRef = useRef(false);
  const tokenRequestRef = useRef(false);
  const tokenRequestTimeRef = useRef<number | null>(null);
  const tokenRequestTimeoutMs = Number(import.meta.env.VITE_LIVEKIT_TOKEN_REQUEST_TIMEOUT_MS ?? 90000);

  // Use session state restoration hook
  useSessionStateRestoration(roomId || '', hasJoined);

  const initializeSession = useCallback(async () => {
    if (initializationRef.current) {
      console.warn('[Session] Already initializing, skipping duplicate call');
      return;
    }
    initializationRef.current = true;

    console.log('[Session] Starting initialization for roomId:', roomId);
    console.log('[Session] Auth state:', { authLoading, user: !!user });
    
    // Wait for auth to load before checking user
    if (authLoading) {
      console.warn('[Session] Auth still loading, skipping initialization');
      initializationRef.current = false;
      return;
    }

    if (!roomId) {
      console.error('[Session] No roomId provided');
      toast({
        title: "Invalid Session",
        description: "No room ID provided",
        variant: "destructive",
      });
      navigate('/');
      return;
    }

    try {
      console.log('Session: Checking for session data');
      
      // First check if session exists at all (bypassing RLS with service role would be ideal, but we'll check count)
      console.log('Session: Checking for session:', roomId);
      
      // Try to fetch the session - check private_sessions first, then events
      let sessionData = null;
      let sessionError = null;
      
      // Check private_sessions table first (1-on-1 consultations)
      // Look by livekit_room_id since that's what gets passed in URL
      const { data: privateSession, error: privateError } = await supabase
        .from('private_sessions')
        .select('*')
        .eq('livekit_room_id', roomId)
        .maybeSingle();
      
      if (privateSession) {
        sessionData = { ...privateSession, session_type: 'private' };
      } else if (!privateError || privateError.code === 'PGRST116') {
        // If not found in private_sessions, check events table (group sessions)
        // Also look by livekit_room_id first, then by id as fallback
        const { data: eventSession, error: eventError } = await supabase
          .from('events')
          .select('*')
          .eq('livekit_room_id', roomId)
          .maybeSingle();
        
        if (eventSession) {
          sessionData = { ...eventSession, session_type: 'public' };
        } else if (!eventError || eventError.code === 'PGRST116') {
          // Fallback: check events by id in case it's a direct event ID
          const { data: eventByIdSession, error: eventByIdError } = await supabase
            .from('events')
            .select('*')
            .eq('id', roomId)
            .maybeSingle();
          
          if (eventByIdSession) {
            sessionData = { ...eventByIdSession, session_type: 'public' };
          } else {
            sessionError = eventByIdError;
          }
        } else {
          sessionError = eventError;
        }
      } else {
        sessionError = privateError;
      }

      if (sessionError) {
        console.error('Session: Query error:', sessionError);
        toast({
          title: "Error Loading Session",
          description: "Unable to access this session. " + sessionError.message,
          variant: "destructive",
        });
        navigate('/');
        return;
      }

      if (!sessionData) {
        console.log('Session: Session not found or no access. Session ID:', roomId);
        
        // Check if it's a permission issue or truly doesn't exist
        // If user is authenticated, they should see public sessions at minimum
        console.log('Session: Showing session not available toast');
        toast({
          title: "Session Not Available",
          description: "This session may not exist, may be private, or you may need to be registered as a devotee to access it.",
          variant: "destructive",
        });
        console.log('Session: Navigating to home');
        navigate('/');
        return;
      }

      console.log('Session: Session found:', sessionData);

      // Extract the actual DB primary key (UUID) for event_participants queries
      const eventDbId = (sessionData as any).id as string;
      setSessionDbId(eventDbId);

      // Store the livekit_room_id for use in join link
      const actualLivekitRoomId = ((sessionData as unknown) as Record<string, unknown>).livekit_room_id as string || roomId;
      setLivekitRoomId(actualLivekitRoomId);

      // Calculate session end time based on session type
      let calculatedEndTime: Date;
      if (sessionData.session_type === 'private') {
        // Private sessions use scheduled_at + duration_minutes
        const startTime = new Date(((sessionData as unknown) as Record<string, unknown>).scheduled_at as string || ((sessionData as unknown) as Record<string, unknown>).preferred_datetime as string);
        const durationMinutes = ((sessionData as unknown) as Record<string, unknown>).duration_minutes as number || 60;
        calculatedEndTime = new Date(startTime.getTime() + durationMinutes * 60 * 1000);
      } else {
        // Group events use end_datetime
        calculatedEndTime = new Date(((sessionData as unknown) as Record<string, unknown>).end_datetime as string || new Date());
      }
      setSessionEndTime(calculatedEndTime);

      // Check if user is registered (for devotees)
      const { data: roles } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id);

      const hasSwami = roles?.some(r => {
        const role = String(r.role);
        return role === 'swamiji' ||
          role === 'facilitator' ||
          role === 'organization_admin' ||
          role === 'org_admin' ||
          role === 'admin' ||
          role === 'superadmin' ||
          role === 'super_admin';
      });
      
      // Get actual user role from database
      const userDbRole = roles?.find(r => [
        'swamiji',
        'facilitator',
        'organization_admin',
        'org_admin',
        'admin',
        'superadmin',
        'super_admin',
        'seeker',
        'devotee',
      ].includes(String(r.role)))?.role || 'seeker';

      // Check if session has been ended
      if (sessionData.status === 'ended' && !hasSwami) {
        toast({
          title: "Session Ended",
          description: "This session has been ended by the host.",
          variant: "destructive",
        });
        navigate('/');
        return;
      }

      // Check if session has passed its scheduled end time
      let endTime: Date;
      if (sessionData.session_type === 'private') {
        const scheduledTime = new Date(((sessionData as unknown) as Record<string, unknown>).scheduled_at as string || ((sessionData as unknown) as Record<string, unknown>).preferred_datetime as string);
        const duration = ((sessionData as unknown) as Record<string, unknown>).duration_minutes as number || 60;
        endTime = new Date(scheduledTime.getTime() + duration * 60 * 1000);
      } else {
        endTime = new Date(((sessionData as unknown) as Record<string, unknown>).end_datetime as string || new Date());
      }
      
      const now = new Date();

      if (now > endTime && !hasSwami) {
        toast({
          title: "Session Has Ended",
          description: "This session ended at " + endTime.toLocaleTimeString() + ". You cannot join past sessions.",
          variant: "destructive",
        });
        navigate('/');
        return;
      }

      // For devotees joining, create/update participant record
      const hostId = sessionData.session_type === 'private' ? (((sessionData as unknown) as Record<string, unknown>).swami_id as string) : (((sessionData as unknown) as Record<string, unknown>).created_by as string);
      if (hostId !== user.id) {
        const { data: existingParticipant } = await supabase
          .from('event_participants')
          .select('id, left_at')
          .eq('session_id', eventDbId)
          .eq('participant_id', user.id)
          .maybeSingle();

        if (!existingParticipant) {
          // Create new participant record
          await supabase
            .from('event_participants')
            .insert({
              session_id: eventDbId,
              participant_id: user.id,
              session_type: sessionData.session_type === 'private' ? 'private_session' : 'event',
              is_moderator: false
            });
        } else if (existingParticipant.left_at) {
          // Rejoin: update left_at to null
          await supabase
            .from('event_participants')
            .update({ left_at: null, joined_at: new Date().toISOString() })
            .eq('id', existingParticipant.id);
        }
      }

      // Get user profile for name
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('user_id', user.id)
        .single();

      console.log('[Session] Calling livekit-token with:', { sessionId: roomId, userRole: hasSwami ? 'host' : 'participant', participantName: profile?.full_name || 'Guest', dbRole: userDbRole, hasSwami, roles });
      
      // Prevent concurrent token requests which can cause "Cannot respond" errors
      if (tokenRequestRef.current) {
        console.error('[Session] Token request already in progress, skipping duplicate. Started:', tokenRequestTimeRef.current);
        throw new Error('Token request already in progress');
      }
      console.log('[Session] Starting token request...');
      tokenRequestRef.current = true;
      tokenRequestTimeRef.current = Date.now();

      try {
        console.log('[Session] Invoking livekit-token function...');
        const tokenStartTime = Date.now();
        const tokenRequestTimeoutMs = Number(import.meta.env.VITE_LIVEKIT_TOKEN_REQUEST_TIMEOUT_MS ?? 90000);
        
        const invokePromise = supabase.functions.invoke('livekit-token', {
          body: {
            sessionId: roomId,
            userRole: userDbRole === 'seeker' ? 'participant' : (userDbRole || 'participant'),
            participantName: profile?.full_name || 'Guest',
            metadata: JSON.stringify({
              role: userDbRole,
              displayRole: hasSwami ? 'host' : 'participant'
            })
          }
        });

        const { data: tokenData, error: tokenError } = await Promise.race([
          invokePromise,
          new Promise<never>((_, reject) =>
            setTimeout(
              () => reject(new Error(`Token generation timed out after ${tokenRequestTimeoutMs}ms. Please refresh and try again.`)),
              Number.isFinite(tokenRequestTimeoutMs) ? tokenRequestTimeoutMs : 90000
            )
          ),
          new Promise<never>((_, reject) => {
            setTimeout(() => {
              reject(new Error(`livekit-token request timed out after ${tokenRequestTimeoutMs}ms`));
            }, tokenRequestTimeoutMs);
          })
        ]);

        const tokenDuration = Date.now() - tokenStartTime;
        console.log(`[Session] livekit-token response received after ${tokenDuration}ms:`, { hasData: !!tokenData, hasError: !!tokenError, errorMsg: tokenError?.message });

        if (tokenError) {
          console.error('[Session] Token error:', tokenError);
          
          // Check for duplicate session error (409 Conflict)
          if (tokenError.message?.includes('DUPLICATE_SESSION') || tokenError.status === 409) {
            console.error('[Session] 🚫 Duplicate session detected - user already logged in');
            toast({
              title: "Already Logged In",
              description: "You are already logged into this session from another device or browser. Please close the other session first.",
              variant: "destructive",
              duration: 8000,
            });
            // Redirect to dashboard after showing error
            setTimeout(() => navigate('/'), 3000);
            return;
          }
          
          throw tokenError;
        }
        
        if (!tokenData || !tokenData.token || !tokenData.serverUrl) {
          console.error('[Session] Invalid token data:', tokenData);
          throw new Error(`Invalid token data: ${JSON.stringify(tokenData)}`);
        }

        console.log('[Session] Setting token and server URL');
        setToken(tokenData.token);
        setServerUrl(tokenData.serverUrl);
        setHasJoined(true);
        console.log('[Session] Token and server URL set successfully');
      } catch (tokenFetchError: any) {
        const tokenDuration = tokenRequestTimeRef.current ? Date.now() - tokenRequestTimeRef.current : 0;
        console.error(`[Session] Failed to get token after ${tokenDuration}ms:`, tokenFetchError?.message);
        console.error('[Session] Error details:', {
          message: tokenFetchError?.message,
          status: tokenFetchError?.status,
          statusText: tokenFetchError?.statusText
        });
        
        // Check if this is a "Cannot respond" error which indicates the function timed out
        if (tokenFetchError?.message?.includes('Cannot respond') || tokenFetchError?.message?.includes('timed out')) {
          console.warn('[Session] Token function timed out');
          throw new Error('Token generation timed out. Please refresh and try again.');
        }
        throw tokenFetchError;
      } finally {
        const totalDuration = tokenRequestTimeRef.current ? Date.now() - tokenRequestTimeRef.current : 0;
        console.log(`[Session] Token request cleanup (total duration: ${totalDuration}ms)`);
        tokenRequestRef.current = false;
        tokenRequestTimeRef.current = null;
      }
      // Save session state for restoration on refresh
      const sessionState = {
        participantName: profile?.full_name || 'Guest',
        participantRole: userDbRole,
        permissions: {
          microphoneEnabled: false,
          cameraEnabled: false,
          canRaiseHand: true,
          isSpeakerAllowed: false,
        },
      };
      const { saveSessionState } = await import('@/hooks/useSessionStateRestoration');
      saveSessionState(roomId || '', sessionState);

      console.log('[Session] Initialization complete, showing success toast');
      toast({
        title: "Connected",
        description: `Joining ${sessionData.title}...`,
      });
    } catch (error: any) {
      console.error('[Session] Error initializing session:', error?.message);
      console.error('[Session] Full error:', {
        message: error?.message,
        status: error?.status
      });
      toast({
        title: "Connection Error",
        description: "Failed to join session. Please try again.",
        variant: "destructive",
      });
      navigate('/');
    } finally {
      console.log('[Session] Initialization cleanup - setting loading to false');
      setIsLoading(false);
      initializationRef.current = false;
      tokenRequestRef.current = false;
    }
  }, [user, roomId, navigate, toast, authLoading]);

  useEffect(() => {
    // Auto-initialize on page load
    console.log('[Session] useEffect triggered for roomId:', roomId);
    console.log('[Session] Current state:', { authLoading, user: !!user, roomId });
    setIsLoading(true);
    initializeSession();

    // Cleanup when navigating away to reset the initialization ref
    return () => {
      console.log('[Session] Cleanup - resetting initialization ref');
      if (initializationRef.current) {
        console.warn('[Session] WARNING: Initialization was still in progress');
      }
      if (tokenRequestRef.current) {
        console.warn('[Session] WARNING: Token request was still in progress');
      }
      initializationRef.current = false;
      tokenRequestRef.current = false;
      tokenRequestTimeRef.current = null;
    };
  }, [roomId, authLoading]);

  const handleLeave = async () => {
    // Update participant record
    if (sessionDbId && user) {
      await supabase
        .from('event_participants')
        .update({ left_at: new Date().toISOString() })
        .eq('session_id', sessionDbId)
        .eq('participant_id', user.id)
        .is('left_at', null);
    }
    
    setToken('');
    toast({
      title: "Left Session",
      description: "You have left the video session",
    });
    navigate('/');
  };

  if (isLoading) {
    console.log('Session: Rendering loading state');
    return (
      <div className="min-h-screen w-full flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <h1 className="text-2xl font-bold mb-4">Loading session...</h1>
          <p className="text-muted-foreground">Connecting to LiveKit...</p>
        </div>
      </div>
    );
  }

  // Only show connection failed if we're not loading and didn't get a token (initialization failed)
  if (!isLoading && !token && !serverUrl) {
    console.log('Session: Rendering connection failed state', { token: !!token, serverUrl: !!serverUrl });
    return (
      <div className="min-h-screen w-full flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Connection Failed</h1>
          <p className="text-muted-foreground mb-6">Unable to connect to the session</p>
          <Button onClick={() => navigate('/')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Go Home
          </Button>
        </div>
      </div>
    );
  }

  console.log('Session: Rendering main session UI', { hasJoined, token: !!token, serverUrl: !!serverUrl });
  return (
    <div className="min-h-screen bg-background p-4 pt-20">
      <div className="max-w-7xl mx-auto space-y-4">
        {!hasJoined && (
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              onClick={handleLeave}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </div>
        )}

        <div className={hasJoined ? "w-full" : "grid grid-cols-1 lg:grid-cols-3 gap-4"}>
          <div className={hasJoined ? "w-full" : "lg:col-span-2"}>
            {hasJoined && sessionEndTime && (
              <LiveKitRoomComponent
                token={token}
                serverUrl={serverUrl}
                onDisconnect={handleLeave}
                sessionId={roomId!}
                sessionRequestId={roomId!}
                sessionEndTime={sessionEndTime}
              />
            )}
          </div>
          
          {!hasJoined && (
            <div>
              <SessionDetails sessionId={roomId!} livekitRoomId={livekitRoomId} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
