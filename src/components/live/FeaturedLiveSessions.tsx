import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, Users, Video } from "lucide-react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";

export default function FeaturedLiveSessions() {
  const navigate = useNavigate();

  const { data: sessions, isLoading } = useQuery({
    queryKey: ["featured-live-sessions"],
    queryFn: async () => {
      // TODO: Update to query from events table instead of live_sessions
      // Query public events that are scheduled for the future
      const { data: eventsData, error } = await supabase
        .from("events")
        .select("*")
        .eq("is_private", false)
        .eq("is_virtual", true)
        .gte("start_datetime", new Date().toISOString())
        .order("start_datetime", { ascending: true })
        .limit(6);

      if (error) throw error;

      // Fetch creator profiles separately
      const creatorIds = eventsData?.map(e => e.created_by).filter(Boolean) || [];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, email")
        .in("user_id", creatorIds);

      // Map profiles to events
      return eventsData?.map(event => ({
        ...event,
        swami: profiles?.find(p => p.user_id === event.created_by),
        // Map event fields to match old session structure for backwards compatibility
        scheduled_at: event.start_datetime,
        title: event.title,
        description: event.description
      }));
    },
  });

  const handleJoinSession = (sessionId: string) => {
    navigate(`/session/${sessionId}`);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="text-center py-12">
          <p className="text-muted-foreground">Loading sessions...</p>
        </CardContent>
      </Card>
    );
  }

  if (!sessions || sessions.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Video className="h-5 w-5" />
            Featured Live Sessions
          </CardTitle>
          <CardDescription>Upcoming public sessions open to everyone</CardDescription>
        </CardHeader>
        <CardContent className="text-center py-8">
          <p className="text-muted-foreground">No upcoming public sessions at the moment.</p>
          <p className="text-sm text-muted-foreground mt-2">Check back soon for new sessions!</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Video className="h-5 w-5" />
          Featured Live Sessions
        </CardTitle>
        <CardDescription>Upcoming public sessions - no registration required</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {sessions.map((session) => (
            <Card key={session.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between mb-2">
                  <Badge variant="secondary">Public</Badge>
                  <Badge variant="outline">{session.status}</Badge>
                </div>
                <CardTitle className="text-lg line-clamp-2">{session.title}</CardTitle>
                <CardDescription className="line-clamp-2">
                  {session.description || "Join this live session"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    <span>{format(new Date(session.scheduled_at), "MMM dd, yyyy")}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    <span>{format(new Date(session.scheduled_at), "h:mm a")}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Users className="h-4 w-4" />
                    <span>Up to {session.max_attendees || 'Unlimited'} participants</span>
                  </div>
                  {session.swami && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <span className="font-medium">Host:</span>
                      <span>{session.swami.full_name}</span>
                    </div>
                  )}
                </div>
                <Button
                  onClick={() => handleJoinSession(session.id)}
                  className="w-full"
                  size="sm"
                >
                  View Details
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}