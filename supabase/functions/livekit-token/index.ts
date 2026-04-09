import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { AccessToken } from "npm:livekit-server-sdk@2.13.2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Check if user already has an active session in the room
async function checkExistingSession(
  roomName: string,
  participantName: string,
  apiKey: string,
  apiSecret: string,
  livekitUrl: string
): Promise<{ hasActiveSession: boolean; existingIdentity?: string }> {
  try {
    // Extract base URL without protocol for API calls
    const baseUrl = livekitUrl.replace('wss://', 'https://').replace('ws://', 'http://');
    
    // Create authorization header using LiveKit API key/secret
    const authString = `${apiKey}:${apiSecret}`;
    const authHeader = `Basic ${btoa(authString)}`;
    
    // Query LiveKit API for room participants
    const response = await fetch(`${baseUrl}/twirp/livekit.RoomService/ListParticipants`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader,
      },
      body: JSON.stringify({ room: roomName }),
    });
    
    if (!response.ok) {
      // Room might not exist yet, which is fine
      if (response.status === 404) {
        return { hasActiveSession: false };
      }
      console.warn(`Failed to check existing participants: ${response.status}`);
      return { hasActiveSession: false };
    }
    
    const data = await response.json();
    const participants = data.participants || [];
    
    // Check if any participant has the same name
    for (const participant of participants) {
      if (participant.name === participantName && participant.state === 'ACTIVE') {
        console.warn(`⚠️ Duplicate login detected: "${participantName}" already active in room "${roomName}"`);
        console.warn(`   Existing identity: ${participant.identity}`);
        return { 
          hasActiveSession: true,
          existingIdentity: participant.identity 
        };
      }
    }
    
    return { hasActiveSession: false };
  } catch (error) {
    console.error('Error checking existing session:', error);
    // On error, allow login (fail open to prevent lockouts)
    return { hasActiveSession: false };
  }
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { sessionId, userRole, participantName, metadata } = await req.json();

    if (!sessionId || !userRole || !participantName) {
      throw new Error('sessionId, userRole, and participantName are required');
    }

    // Normalize the role to lowercase for consistent matching
    const normalizedRole = (userRole as string).trim().toLowerCase();

    const apiKey = Deno.env.get('LIVEKIT_API_KEY');
    const apiSecret = Deno.env.get('LIVEKIT_API_SECRET');
    const livekitUrl = Deno.env.get('LIVEKIT_URL');

    if (!apiKey || !apiSecret || !livekitUrl) {
      throw new Error('LiveKit API credentials and URL not configured');
    }

    console.log('Generating LiveKit token for:', { sessionId, userRole: normalizedRole, participantName });

    // 🚫 PREVENT DUPLICATE LOGINS: Check if user already has an active session
    console.log('Checking for existing active session...');
    const existingSession = await checkExistingSession(
      sessionId,
      participantName,
      apiKey,
      apiSecret,
      livekitUrl
    );
    
    if (existingSession.hasActiveSession) {
      console.error(`❌ Duplicate login blocked for "${participantName}" in room "${sessionId}"`);
      console.error(`   Existing identity: ${existingSession.existingIdentity}`);
      
      return new Response(JSON.stringify({ 
        error: 'DUPLICATE_SESSION',
        message: `You are already logged into this session from another device or browser. Please close the other session first or wait a moment and try again.`,
        details: {
          participantName,
          existingIdentity: existingSession.existingIdentity,
          roomId: sessionId
        }
      }), {
        status: 409, // Conflict status code
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    console.log('✅ No existing session found, proceeding with token generation');

    // Generate unique identity
    const identity = `${normalizedRole}_${participantName}_${Date.now()}`;
    
    // Parse metadata if it's a string
    let parsedMetadata = {};
    try {
      parsedMetadata = typeof metadata === 'string' ? JSON.parse(metadata) : (metadata || {});
    } catch (e) {
      console.warn('Failed to parse metadata, using empty object');
    }
    
    // IMPORTANT: All users should be able to publish video/audio
    // Grant publish permission to ALL roles - no restriction
    const canPublish = true;
    const canPublishData = true; // Allow chat for all participants
    const canSubscribe = true; // Allow viewing for all participants

    console.log('LiveKit token permissions:', { userRole: normalizedRole, canPublish, canPublishData, canSubscribe });

    // Use official LiveKit SDK to generate token
    const at = new AccessToken(apiKey, apiSecret, {
      identity: identity,
      name: participantName, // Set display name
      ttl: '1h',
      metadata: JSON.stringify(parsedMetadata), // Properly set metadata as stringified JSON
    });

    at.addGrant({
      room: sessionId,
      roomJoin: true,
      canPublish: canPublish,
      canSubscribe: canSubscribe,
      canPublishData: canPublishData,
    });

    const token = await at.toJwt();

    console.log('LiveKit token generated successfully for:', identity);

    return new Response(JSON.stringify({ 
      token,
      identity,
      room: sessionId,
      serverUrl: livekitUrl,
      permissions: {
        canPublish,
        canSubscribe,
        canPublishData
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error generating LiveKit token:', error);
    return new Response(JSON.stringify({ 
      error: 'Failed to generate LiveKit token',
      details: (error as Error).message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
