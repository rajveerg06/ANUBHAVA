import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log("Starting smart auto-end sessions job...");

    // Find sessions that are past their scheduled end time but not yet ended
    const { data: candidateSessions, error: queryError } = await supabase
      .from("live_sessions")
      .select("id, title, scheduled_at, duration_minutes, status")
      .neq("status", "ended");

    if (queryError) {
      console.error("Error querying sessions:", queryError);
      throw queryError;
    }

    if (!candidateSessions || candidateSessions.length === 0) {
      console.log("No active sessions found");
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "No active sessions to check",
          ended_count: 0 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Filter sessions where end time has passed
    const now = new Date();
    const expiredSessions = candidateSessions.filter(session => {
      const scheduledTime = new Date(session.scheduled_at);
      const endTime = new Date(scheduledTime.getTime() + session.duration_minutes * 60 * 1000);
      return now > endTime;
    });

    console.log(`Found ${expiredSessions.length} sessions past scheduled end time`);

    if (expiredSessions.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "No expired sessions found",
          ended_count: 0 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // For each expired session, check if all participants have left
    const sessionsToEnd = [];
    
    for (const session of expiredSessions) {
      // Check for active participants (left_at IS NULL)
      const { data: activeParticipants, error: participantError } = await supabase
        .from("session_participants")
        .select("id")
        .eq("session_id", session.id)
        .is("left_at", null);

      if (participantError) {
        console.error(`Error checking participants for session ${session.id}:`, participantError);
        continue;
      }

      // If no active participants, mark for ending
      if (!activeParticipants || activeParticipants.length === 0) {
        sessionsToEnd.push(session);
        console.log(`Session ${session.id} (${session.title}) ready to end - no active participants`);
      } else {
        console.log(`Session ${session.id} (${session.title}) still has ${activeParticipants.length} active participant(s) - skipping`);
      }
    }

    if (sessionsToEnd.length === 0) {
      console.log("No sessions ready to end (all have active participants)");
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "All expired sessions still have active participants",
          ended_count: 0,
          sessions_with_participants: expiredSessions.length
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update sessions to ended status
    const sessionIds = sessionsToEnd.map(s => s.id);
    const { error: updateError } = await supabase
      .from("live_sessions")
      .update({ status: "ended" })
      .in("id", sessionIds);

    if (updateError) {
      console.error("Error updating sessions:", updateError);
      throw updateError;
    }

    console.log(`Successfully ended ${sessionIds.length} sessions:`, sessionIds);

    // Log ended sessions for audit
    for (const session of sessionsToEnd) {
      console.log(`✓ Ended session: ${session.id} - ${session.title}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Ended ${sessionIds.length} expired sessions with no active participants`,
        ended_count: sessionIds.length,
        session_ids: sessionIds,
        sessions_still_active: expiredSessions.length - sessionIds.length
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error in auto-end-sessions:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: (error as Error).message 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
