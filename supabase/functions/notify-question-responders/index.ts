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

    const { questionId, organizationId, swamijiId, askerName, questionTitle } = await req.json();

    // Get swamiji details
    const { data: swamijiProfile } = await supabase
      .from('profiles')
      .select('user_id, full_name')
      .eq('user_id', swamijiId)
      .single();

    // Get org admins for the organization
    const { data: orgAdmins } = await supabase
      .from('profiles')
      .select('user_id, full_name')
      .eq('organization_id', organizationId);

    if (!orgAdmins || orgAdmins.length === 0) {
      console.log('No org admins found for organization');
    }

    // Filter for actual org admin role
    const { data: orgAdminRoles } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'organization_admin')
      .in('user_id', orgAdmins?.map(a => a.user_id) || []);

    const orgAdminUserIds = orgAdminRoles?.map(r => r.user_id) || [];

    // Create notifications
    const notifications = [];

    // Notify swamiji
    if (swamijiProfile) {
      notifications.push({
        user_id: swamijiProfile.user_id,
        type: 'question_received',
        title: 'New Question',
        message: `${askerName} asked: "${questionTitle}"`,
        metadata: {
          question_id: questionId,
          organization_id: organizationId,
          asker_name: askerName,
        },
      });
    }

    // Notify org admins
    for (const adminId of orgAdminUserIds) {
      notifications.push({
        user_id: adminId,
        type: 'question_received',
        title: 'New Question',
        message: `${askerName} asked: "${questionTitle}"`,
        metadata: {
          question_id: questionId,
          organization_id: organizationId,
          asker_name: askerName,
        },
      });
    }

    if (notifications.length > 0) {
      const { error: insertError } = await supabase
        .from('notifications')
        .insert(notifications);

      if (insertError) {
        console.error('Error inserting notifications:', insertError);
        throw insertError;
      }
    }

    return new Response(
      JSON.stringify({ message: 'Notifications sent successfully', count: notifications.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error) {
    console.error('Error in notify-question-responders:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
