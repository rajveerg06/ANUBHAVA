import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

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

    const { eventId, eventTitle, cancelledBy } = await req.json();

    console.log('Notifying about cancelled event:', { eventId, eventTitle, cancelledBy });

    const notifications: any[] = [];

    // Get event details including description for cohosts
    const { data: event } = await supabase
      .from('events')
      .select('title, description, organization_id')
      .eq('id', eventId)
      .single();

    if (!event) {
      throw new Error('Event not found');
    }

    // Get all registered seekers for this event
    const { data: registrations } = await supabase
      .from('event_registrations')
      .select('user_id')
      .eq('event_id', eventId);

    if (registrations && registrations.length > 0) {
      const seekerIds = registrations.map(reg => reg.user_id);

      // Get seeker profiles for notification messages
      const { data: seekerProfiles } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', seekerIds);

      const seekerMap = new Map(seekerProfiles?.map(p => [p.user_id, p]) || []);

      // Create notifications for registered seekers
      seekerIds.forEach(seekerId => {
        const seekerProfile = seekerMap.get(seekerId);
        notifications.push({
          user_id: seekerId,
          type: 'event_cancelled',
          title: 'Event Cancelled',
          message: `The event "${event.title}" that you registered for has been cancelled.`,
          metadata: {
            event_id: eventId,
            event_title: event.title,
            cancelled_by: cancelledBy,
          },
        });
      });
    }

    // Get cohosts from event description
    const cohostMatch = event.description?.match(/\[VIDEO_SESSION_COHOSTS:\s*([^\]]+)\]/);
    if (cohostMatch) {
      const cohostIds = cohostMatch[1].split(',').map((id: string) => id.trim());

      if (cohostIds.length > 0) {
        // Get cohost profiles for notification messages
        const { data: cohostProfiles } = await supabase
          .from('profiles')
          .select('user_id, full_name')
          .in('user_id', cohostIds);

        const cohostMap = new Map(cohostProfiles?.map(p => [p.user_id, p]) || []);

        // Create notifications for cohosts
        cohostIds.forEach((cohostId: string) => {
          const cohostProfile = cohostMap.get(cohostId);
          notifications.push({
            user_id: cohostId,
            type: 'event_cancelled',
            title: 'Event Cancelled',
            message: `The event "${event.title}" where you were listed as a cohost has been cancelled.`,
            metadata: {
              event_id: eventId,
              event_title: event.title,
              cancelled_by: cancelledBy,
              role: 'cohost',
            },
          });
        });
      }
    }

    // Insert all notifications
    if (notifications.length > 0) {
      const { error: insertError } = await supabase
        .from('notifications')
        .insert(notifications);

      if (insertError) {
        console.error('Error inserting notifications:', insertError);
        throw insertError;
      }

      console.log(`Successfully sent ${notifications.length} cancellation notifications`);
    } else {
      console.log('No users to notify about event cancellation');
    }

    return new Response(
      JSON.stringify({
        message: 'Event cancellation notifications sent successfully',
        notified_count: notifications.length
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error) {
    console.error('Error in notify-event-cancelled:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});