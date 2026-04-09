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

    const { organizationId, organizationName, createdBy } = await req.json();

    // Get creator details
    const { data: creatorProfile } = await supabase
      .from('profiles')
      .select('full_name, email')
      .eq('user_id', createdBy)
      .single();

    // Get all facilitators
    const { data: facilitators } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'facilitator');

    if (!facilitators || facilitators.length === 0) {
      console.log('No facilitators found');
      return new Response(
        JSON.stringify({ message: 'No facilitators to notify' }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
      );
    }

    // Create notifications for all facilitators
    const notifications = facilitators.map(facilitator => ({
      user_id: facilitator.user_id,
      type: 'organization_approval',
      title: 'New Organization Pending Approval',
      message: `${creatorProfile?.full_name || 'A user'} has submitted "${organizationName}" for approval`,
      metadata: {
        organization_id: organizationId,
        organization_name: organizationName,
        created_by: createdBy,
        creator_name: creatorProfile?.full_name,
        creator_email: creatorProfile?.email,
      },
    }));

    const { error: insertError } = await supabase
      .from('notifications')
      .insert(notifications);

    if (insertError) {
      console.error('Error inserting notifications:', insertError);
      throw insertError;
    }

    return new Response(
      JSON.stringify({ message: 'Facilitators notified successfully' }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error) {
    console.error('Error in notify-facilitators:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
