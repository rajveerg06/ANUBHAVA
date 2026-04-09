import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '@/components/auth/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

/**
 * SharedEventLink
 * 
 * This component handles the shared event link flow:
 * 1. If user is NOT logged in → redirect to auth with the session URL as redirect
 * 2. If user IS logged in → redirect to the actual session
 * 3. Validates that the event/session exists before redirecting
 */
export default function SharedEventLink() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const [isValidating, setIsValidating] = useState(true);
  const [isValid, setIsValid] = useState(false);

  useEffect(() => {
    const validateAndRedirect = async () => {
      // Wait for auth to load
      if (loading) {
        return;
      }

      if (!roomId) {
        toast({
          title: "Invalid Link",
          description: "No session ID provided",
          variant: "destructive",
        });
        navigate('/');
        return;
      }

      // Check if the session/event exists
      try {
        console.log('[SharedEventLink] Validating session:', roomId);

        // Check private_sessions first (1-on-1 consultations)
        const { data: privateSession, error: privateError } = await supabase
          .from('private_sessions')
          .select('id, livekit_room_id')
          .eq('livekit_room_id', roomId)
          .maybeSingle();

        if (privateSession) {
          console.log('[SharedEventLink] Found private session');
          setIsValid(true);
          setIsValidating(false);
          return;
        }

        // Check events table (group sessions)
        const { data: eventSession, error: eventError } = await supabase
          .from('events')
          .select('id, livekit_room_id')
          .eq('livekit_room_id', roomId)
          .maybeSingle();

        if (eventSession) {
          console.log('[SharedEventLink] Found event session');
          setIsValid(true);
          setIsValidating(false);
          return;
        }

        // Fallback: check events by id
        if (!eventError || eventError.code === 'PGRST116') {
          const { data: eventByIdSession, error: eventByIdError } = await supabase
            .from('events')
            .select('id, livekit_room_id')
            .eq('id', roomId)
            .maybeSingle();

          if (eventByIdSession) {
            console.log('[SharedEventLink] Found event session by ID');
            setIsValid(true);
            setIsValidating(false);
            return;
          }
        }

        // Session not found
        console.log('[SharedEventLink] Session not found:', roomId);
        toast({
          title: "Session Not Found",
          description: "This session link is invalid or expired",
          variant: "destructive",
        });
        navigate('/');
        setIsValidating(false);
      } catch (error) {
        console.error('[SharedEventLink] Error validating session:', error);
        toast({
          title: "Error",
          description: "Failed to validate session link",
          variant: "destructive",
        });
        navigate('/');
        setIsValidating(false);
      }
    };

    validateAndRedirect();
  }, [loading, roomId, navigate, toast]);

  // Still loading auth state
  if (loading || isValidating) {
    return (
      <div className="flex items-center justify-center min-h-screen w-full bg-gradient-to-br from-slate-900 to-slate-800">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto"></div>
          <p className="text-white">Loading...</p>
        </div>
      </div>
    );
  }

  // Session not valid
  if (!isValid) {
    return <Navigate to="/" replace />;
  }

  // User is not logged in → redirect to auth with the session URL as the intended destination
  if (!user) {
    console.log('[SharedEventLink] User not authenticated, redirecting to auth');
    // Store the intended session URL in sessionStorage so Auth can redirect back after login
    sessionStorage.setItem('redirectAfterAuth', `/session/${roomId}`);
    return <Navigate to="/auth" replace />;
  }

  // User is logged in → redirect to the actual session
  console.log('[SharedEventLink] User authenticated, redirecting to session:', roomId);
  return <Navigate to={`/session/${roomId}`} replace />;
}
