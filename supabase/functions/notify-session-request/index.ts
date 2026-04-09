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

    const { sessionRequestId, seekerId, swamijiId, title } = await req.json();

    console.log('Notifying about session request:', { sessionRequestId, seekerId, swamijiId, title });

    // Get seeker details
    const { data: seekerProfile } = await supabase
      .from('profiles')
      .select('full_name, email')
      .eq('user_id', seekerId)
      .single();

    // Get swamiji's organization
    const { data: swamijiProfile } = await supabase
      .from('profiles')
      .select('organization_id, full_name')
      .eq('user_id', swamijiId)
      .single();

    if (!swamijiProfile?.organization_id) {
      console.log('Swamiji has no organization, skipping org admin notification');
      return new Response(
        JSON.stringify({ message: 'No organization admin to notify' }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    }

    // Get organization admins for this organization
    const { data: orgAdminRoles } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'organization_admin');

    if (!orgAdminRoles || orgAdminRoles.length === 0) {
      console.log('No organization admins found');
      return new Response(
        JSON.stringify({ message: 'No organization admins to notify' }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    }

    const orgAdminUserIds = orgAdminRoles.map(r => r.user_id);

    // Get org admin profiles for this specific organization
    const { data: orgAdmins } = await supabase
      .from('profiles')
      .select('user_id')
      .in('user_id', orgAdminUserIds)
      .eq('organization_id', swamijiProfile.organization_id);

    if (!orgAdmins || orgAdmins.length === 0) {
      console.log('No organization admins found for this organization');
      return new Response(
        JSON.stringify({ message: 'No organization admins for this org' }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    }

    // Create notifications for org admins
    const notifications = orgAdmins.map(admin => ({
      user_id: admin.user_id,
      type: 'session_request',
      title: 'New Session Request',
      message: `${seekerProfile?.full_name || 'A user'} has requested a session with ${swamijiProfile.full_name}: "${title}"`,
      metadata: {
        session_request_id: sessionRequestId,
        seeker_id: seekerId,
        swamiji_id: swamijiId,
        seeker_name: seekerProfile?.full_name,
        swamiji_name: swamijiProfile.full_name,
        session_title: title,
      },
    }));

    // Also notify the swamiji
    notifications.push({
      user_id: swamijiId,
      type: 'session_request',
      title: 'New Session Request',
      message: `${seekerProfile?.full_name || 'A user'} has requested a session: "${title}"`,
      metadata: {
        session_request_id: sessionRequestId,
        seeker_id: seekerId,
        swamiji_id: swamijiId,
        seeker_name: seekerProfile?.full_name,
        swamiji_name: swamijiProfile.full_name,
        session_title: title,
      },
    });

    const { error: insertError } = await supabase
      .from('notifications')
      .insert(notifications);

    if (insertError) {
      console.error('Error inserting notifications:', insertError);
      throw insertError;
    }

    console.log(`Successfully notified ${notifications.length} users`);

    return new Response(
      JSON.stringify({ message: 'Notifications sent successfully' }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error) {
    console.error('Error in notify-session-request:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
