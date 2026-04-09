import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.56.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const now = new Date();
    
    // Calculate target dates (with 12-hour buffer on each side for 24-hour window)
    const sevenDaysFromNow = new Date(now);
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
    sevenDaysFromNow.setHours(0, 0, 0, 0);
    
    const sevenDaysEnd = new Date(sevenDaysFromNow);
    sevenDaysEnd.setDate(sevenDaysEnd.getDate() + 1);
    
    const oneDayFromNow = new Date(now);
    oneDayFromNow.setDate(oneDayFromNow.getDate() + 1);
    oneDayFromNow.setHours(0, 0, 0, 0);
    
    const oneDayEnd = new Date(oneDayFromNow);
    oneDayEnd.setDate(oneDayEnd.getDate() + 1);

    console.log('Checking for upcoming events:', {
      sevenDays: sevenDaysFromNow.toISOString(),
      oneDay: oneDayFromNow.toISOString()
    });

    // Query events happening in 7 days
    const { data: sevenDayEvents, error: error7 } = await supabase
      .from('events')
      .select('*')
      .gte('start_datetime', sevenDaysFromNow.toISOString())
      .lt('start_datetime', sevenDaysEnd.toISOString())
      .eq('status', 'scheduled');

    // Query events happening in 1 day
    const { data: oneDayEvents, error: error1 } = await supabase
      .from('events')
      .select('*')
      .gte('start_datetime', oneDayFromNow.toISOString())
      .lt('start_datetime', oneDayEnd.toISOString())
      .eq('status', 'scheduled');

    if (error7 || error1) {
      throw new Error('Error fetching events: ' + (error7?.message || error1?.message));
    }

    const notifications: any[] = [];
    let eventsProcessed = 0;

    // Helper function to get recipients for an event
    async function getEventRecipients(event: any) {
      const recipients = new Set<string>();

      // If registration required, get registered users
      if (event.registration_required) {
        const { data: registrations } = await supabase
          .from('event_registrations')
          .select('user_id')
          .eq('event_id', event.id)
          .neq('attendance_status', 'cancelled');

        if (registrations) {
          registrations.forEach(reg => recipients.add(reg.user_id));
        }
      } else {
        // If no registration required and event has org, notify all org members
        if (event.organization_id) {
          const { data: orgMembers } = await supabase
            .from('profiles')
            .select('user_id')
            .eq('organization_id', event.organization_id);

          if (orgMembers) {
            orgMembers.forEach(member => recipients.add(member.user_id));
          }
        }
      }

      // Always include facilitators
      const { data: facilitators } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'facilitator');

      if (facilitators) {
        facilitators.forEach(fac => recipients.add(fac.user_id));
      }

      return Array.from(recipients);
    }

    // Helper function to check if notification already sent
    async function isAlreadyNotified(userId: string, eventId: string, type: string) {
      const twoDaysAgo = new Date(now);
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

      const { data } = await supabase
        .from('notifications')
        .select('id')
        .eq('user_id', userId)
        .eq('type', type)
        .contains('metadata', { event_id: eventId })
        .gte('created_at', twoDaysAgo.toISOString())
        .limit(1);

      return data && data.length > 0;
    }

    // Process 7-day reminder events
    if (sevenDayEvents && sevenDayEvents.length > 0) {
      console.log(`Processing ${sevenDayEvents.length} events for 7-day reminders`);
      
      for (const event of sevenDayEvents) {
        const recipients = await getEventRecipients(event);
        eventsProcessed++;

        const eventDate = new Date(event.start_datetime).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Asia/Kolkata'
        });

        for (const userId of recipients) {
          // Check if already notified
          const alreadyNotified = await isAlreadyNotified(userId, event.id, 'event_reminder_7_days');
          
          if (!alreadyNotified) {
            notifications.push({
              user_id: userId,
              type: 'event_reminder_7_days',
              title: `Reminder: ${event.title} in 7 days`,
              message: `Event "${event.title}" starts on ${eventDate}`,
              metadata: {
                event_id: event.id,
                organization_id: event.organization_id,
                start_datetime: event.start_datetime,
                days_until: 7
              }
            });
          }
        }
      }
    }

    // Process 1-day reminder events
    if (oneDayEvents && oneDayEvents.length > 0) {
      console.log(`Processing ${oneDayEvents.length} events for 1-day reminders`);
      
      for (const event of oneDayEvents) {
        const recipients = await getEventRecipients(event);
        eventsProcessed++;

        const eventDate = new Date(event.start_datetime).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Asia/Kolkata'
        });

        for (const userId of recipients) {
          // Check if already notified
          const alreadyNotified = await isAlreadyNotified(userId, event.id, 'event_reminder_1_day');
          
          if (!alreadyNotified) {
            notifications.push({
              user_id: userId,
              type: 'event_reminder_1_day',
              title: `Reminder: ${event.title} tomorrow`,
              message: `Event "${event.title}" starts on ${eventDate}`,
              metadata: {
                event_id: event.id,
                organization_id: event.organization_id,
                start_datetime: event.start_datetime,
                days_until: 1
              }
            });
          }
        }
      }
    }

    // Insert all notifications
    let notificationsSent = 0;
    if (notifications.length > 0) {
      const { error: insertError } = await supabase
        .from('notifications')
        .insert(notifications);

      if (insertError) {
        console.error('Error inserting notifications:', insertError);
        throw insertError;
      }

      notificationsSent = notifications.length;
      console.log(`Successfully sent ${notificationsSent} reminder notifications`);
    } else {
      console.log('No reminder notifications to send');
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        events_checked: eventsProcessed,
        notifications_sent: notificationsSent,
        summary: {
          seven_day_events: sevenDayEvents?.length || 0,
          one_day_events: oneDayEvents?.length || 0
        }
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Error in check-upcoming-events:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
});
