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

    const { seekerId, swamijiId, title, seekerName } = await req.json();

    console.log('Notifying about cancelled session request:', { seekerId, swamijiId, title });

    // Get swamiji's organization
    const { data: swamijiProfile } = await supabase
      .from('profiles')
      .select('organization_id, full_name')
      .eq('user_id', swamijiId)
      .single();

    const notifications = [];

    // Notify the swamiji
    notifications.push({
      user_id: swamijiId,
      type: 'session_cancelled',
      title: 'Session Request Cancelled',
      message: `${seekerName || 'A devotee'} has cancelled their session request: "${title}"`,
      metadata: {
        seeker_id: seekerId,
        swamiji_id: swamijiId,
        seeker_name: seekerName,
        session_title: title,
      },
    });

    // If swamiji has an organization, notify org admins
    if (swamijiProfile?.organization_id) {
      const { data: orgAdminRoles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'organization_admin');

      if (orgAdminRoles && orgAdminRoles.length > 0) {
        const orgAdminUserIds = orgAdminRoles.map(r => r.user_id);

        const { data: orgAdmins } = await supabase
          .from('profiles')
          .select('user_id')
          .in('user_id', orgAdminUserIds)
          .eq('organization_id', swamijiProfile.organization_id);

        if (orgAdmins && orgAdmins.length > 0) {
          orgAdmins.forEach(admin => {
            notifications.push({
              user_id: admin.user_id,
              type: 'session_cancelled',
              title: 'Session Request Cancelled',
              message: `${seekerName || 'A devotee'} has cancelled their session request with ${swamijiProfile.full_name}: "${title}"`,
              metadata: {
                seeker_id: seekerId,
                swamiji_id: swamijiId,
                seeker_name: seekerName,
                swamiji_name: swamijiProfile.full_name,
                session_title: title,
              },
            });
          });
        }
      }
    }

    const { error: insertError } = await supabase
      .from('notifications')
      .insert(notifications);

    if (insertError) {
      console.error('Error inserting notifications:', insertError);
      throw insertError;
    }

    console.log(`Successfully notified ${notifications.length} users`);

    return new Response(
      JSON.stringify({ message: 'Cancellation notifications sent successfully' }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error) {
    console.error('Error in notify-session-cancelled:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
