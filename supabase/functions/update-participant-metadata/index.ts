import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { AccessToken } from "npm:livekit-server-sdk@2.13.2";

interface UpdateMetadataRequest {
  roomName: string;
  participantIdentity: string;
  metadata: Record<string, any>;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { roomName, participantIdentity, metadata } = (await req.json()) as UpdateMetadataRequest;

    if (!roomName || !participantIdentity) {
      return new Response(
        JSON.stringify({ error: "Missing roomName or participantIdentity" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const apiKey = Deno.env.get("LIVEKIT_API_KEY");
    const apiSecret = Deno.env.get("LIVEKIT_API_SECRET");
    const liveKitUrl = Deno.env.get("LIVEKIT_URL");

    if (!apiKey || !apiSecret || !liveKitUrl) {
      console.error("Missing LiveKit configuration");
      return new Response(
        JSON.stringify({ error: "Server configuration error" }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Create JWT token for admin access
    const at = new AccessToken(apiKey, apiSecret);
    const token = at.toJwt();

    // Call LiveKit API to update participant metadata
    const updateUrl = `${liveKitUrl}/twirp/livekit.RoomService/UpdateParticipant`;
    
    const response = await fetch(updateUrl, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        room: roomName,
        identity: participantIdentity,
        metadata: JSON.stringify(metadata),
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error("LiveKit API error:", error);
      throw new Error(`LiveKit API error: ${response.status}`);
    }

    const result = await response.json();

    return new Response(
      JSON.stringify({
        success: true,
        participant: result,
      }),
      { headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: (error as Error).message || "Internal server error" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});
