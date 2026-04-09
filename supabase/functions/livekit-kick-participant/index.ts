import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { RoomServiceClient } from 'https://esm.sh/livekit-server-sdk@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { roomName, participantIdentity } = await req.json();
    
    if (!roomName || !participantIdentity) {
      return new Response(
        JSON.stringify({ error: 'Missing roomName or participantIdentity' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Verify user is authorized (host, admin, facilitator)
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );
    
    const {
      data: { user },
    } = await supabaseClient.auth.getUser();
    
    if (!user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Check if user has permission
    const { data: roles } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);
    
    const hasAdminRole = roles?.some((r: any) => 
      r.role === 'swamiji' || 
      r.role === 'organization_admin' || 
      r.role === 'facilitator'
    );
    
    // Also check if user is the session host
    const { data: session } = await supabaseClient
      .from('live_sessions')
      .select('swami_id')
      .eq('livekit_room_id', roomName)
      .single();
    
    const isHost = session?.swami_id === user.id;
    
    if (!hasAdminRole && !isHost) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: You do not have permission to remove participants' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Use LiveKit admin API to remove participant
    const livekitUrl = Deno.env.get('LIVEKIT_URL');
    const apiKey = Deno.env.get('LIVEKIT_API_KEY');
    const apiSecret = Deno.env.get('LIVEKIT_API_SECRET');
    
    if (!livekitUrl || !apiKey || !apiSecret) {
      console.error('Missing LiveKit credentials');
      return new Response(
        JSON.stringify({ error: 'Server configuration error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const roomService = new RoomServiceClient(livekitUrl, apiKey, apiSecret);
    
    await roomService.removeParticipant(roomName, participantIdentity);
    
    console.log(`Removed participant ${participantIdentity} from room ${roomName}`);
    
    return new Response(
      JSON.stringify({ success: true, message: 'Participant removed successfully' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in livekit-kick-participant:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message || 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
