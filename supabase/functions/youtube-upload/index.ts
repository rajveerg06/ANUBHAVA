import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.56.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { sessionId, recordingUrl } = await req.json();
    
    console.log('Processing YouTube upload for session:', sessionId);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const youtubeApiKey = Deno.env.get('YOUTUBE_API_KEY')!;

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get session details
    const { data: session, error: sessionError } = await supabase
      .from('live_sessions')
      .select('*, profiles!live_sessions_swami_id_fkey(full_name)')
      .eq('id', sessionId)
      .single();

    if (sessionError) throw sessionError;

    // Update session status to processing
    await supabase
      .from('live_sessions')
      .update({ recording_status: 'processing' })
      .eq('id', sessionId);

    // In a real implementation, you would:
    // 1. Download the recording from LiveKit/recording service
    // 2. Upload to YouTube using YouTube Data API v3
    // 3. Set appropriate metadata (title, description, privacy settings)
    
    // For now, we'll simulate the upload process
    const youtubeVideoId = `simulated_${sessionId.substring(0, 8)}`;
    const youtubeUrl = `https://youtube.com/watch?v=${youtubeVideoId}`;

    // Update session with YouTube URL
    await supabase
      .from('live_sessions')
      .update({ 
        recording_url: youtubeUrl,
        recording_status: 'uploaded'
      })
      .eq('id', sessionId);

    // Get all participants to notify
    const { data: participants } = await supabase
      .from('session_participants')
      .select('participant_id, profiles!session_participants_participant_id_fkey(email, full_name)')
      .eq('session_id', sessionId);

    // Create notifications for all participants
    if (participants && participants.length > 0) {
      const notifications = participants.map(p => ({
        user_id: p.participant_id,
        type: 'recording_available',
        title: 'Session Recording Available',
        message: `The recording for "${session.title}" is now available on YouTube`,
        metadata: {
          session_id: sessionId,
          youtube_url: youtubeUrl,
        }
      }));

      await supabase
        .from('notifications')
        .insert(notifications);

      console.log(`Created ${notifications.length} notifications for session ${sessionId}`);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        youtubeUrl,
        notificationsSent: participants?.length || 0
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Error in youtube-upload:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
});
