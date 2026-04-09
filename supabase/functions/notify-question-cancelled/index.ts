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

    const { userId, organizationId, title, userName } = await req.json();

    console.log('Notifying about cancelled question:', { userId, organizationId, title });

    const notifications: Array<{
      user_id: string;
      type: string;
      title: string;
      message: string;
      metadata: any;
    }> = [];

    // Get organization admins
    const { data: orgAdminRoles } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'organization_admin');

    if (orgAdminRoles && orgAdminRoles.length > 0) {
      const orgAdminUserIds = orgAdminRoles.map(r => r.user_id);

      const { data: orgAdmins } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', orgAdminUserIds)
        .eq('organization_id', organizationId);

      if (orgAdmins && orgAdmins.length > 0) {
        orgAdmins.forEach(admin => {
          notifications.push({
            user_id: admin.user_id,
            type: 'question_cancelled',
            title: 'Question Cancelled',
            message: `${userName || 'A devotee'} has cancelled their question: "${title}"`,
            metadata: {
              user_id: userId,
              organization_id: organizationId,
              user_name: userName,
              question_title: title,
            },
          });
        });
      }
    }

    // Get swamijis in the organization
    const { data: swamijiRoles } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'swamiji');

    if (swamijiRoles && swamijiRoles.length > 0) {
      const swamijiUserIds = swamijiRoles.map(r => r.user_id);

      const { data: swamijis } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', swamijiUserIds)
        .eq('organization_id', organizationId);

      if (swamijis && swamijis.length > 0) {
        swamijis.forEach(swami => {
          notifications.push({
            user_id: swami.user_id,
            type: 'question_cancelled',
            title: 'Question Cancelled',
            message: `${userName || 'A devotee'} has cancelled their question: "${title}"`,
            metadata: {
              user_id: userId,
              organization_id: organizationId,
              user_name: userName,
              question_title: title,
            },
          });
        });
      }
    }

    if (notifications.length === 0) {
      console.log('No recipients found for question cancellation notification');
      return new Response(
        JSON.stringify({ message: 'No recipients to notify' }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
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
    console.error('Error in notify-question-cancelled:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
