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

    const { 
      event_id, 
      title, 
      created_by, 
      organization_id, 
      is_private, 
      event_type,
      start_datetime 
    } = await req.json();

    console.log('Processing event creation notification:', { 
      event_id, 
      title, 
      organization_id,
      is_private 
    });

    // Fetch creator's profile
    const { data: creatorProfile } = await supabase
      .from('profiles')
      .select('full_name, organization_id')
      .eq('user_id', created_by)
      .single();

    const creatorName = creatorProfile?.full_name || 'Someone';
    const eventVisibility = is_private ? 'private' : 'public';
    
    // Format start datetime for display
    const eventDate = new Date(start_datetime).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata'
    });

    const notifications: any[] = [];

    // 1. Notify organization members if event has organization_id
    if (organization_id) {
      const { data: orgMembers } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('organization_id', organization_id)
        .neq('user_id', created_by); // Exclude creator

      if (orgMembers && orgMembers.length > 0) {
        console.log(`Notifying ${orgMembers.length} organization members`);
        
        for (const member of orgMembers) {
          notifications.push({
            user_id: member.user_id,
            type: 'event_created',
            title: `New Event: ${title}`,
            message: `${creatorName} created a ${eventVisibility} ${event_type}: "${title}" on ${eventDate}`,
            metadata: {
              event_id,
              creator_id: created_by,
              organization_id,
              start_datetime,
              is_private
            }
          });
        }
      }
    }

    // 2. Notify all facilitators
    const { data: facilitators } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'facilitator');

    if (facilitators && facilitators.length > 0) {
      console.log(`Notifying ${facilitators.length} facilitators`);
      
      for (const facilitator of facilitators) {
        // Avoid duplicate if facilitator is already in org members
        const alreadyNotified = notifications.some(
          n => n.user_id === facilitator.user_id
        );
        
        if (!alreadyNotified) {
          notifications.push({
            user_id: facilitator.user_id,
            type: 'event_created',
            title: `New Event: ${title}`,
            message: `${creatorName} created a ${eventVisibility} ${event_type}: "${title}" on ${eventDate}`,
            metadata: {
              event_id,
              creator_id: created_by,
              organization_id,
              start_datetime,
              is_private
            }
          });
        }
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

      console.log(`Successfully sent ${notifications.length} notifications`);
    } else {
      console.log('No users to notify');
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        notifications_sent: notifications.length 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Error in notify-event-created:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
});
