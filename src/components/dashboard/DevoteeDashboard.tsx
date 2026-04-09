import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/auth/AuthContext';
import { Calendar, MessageCircle, Users, Video, Building2, TrendingUp, CheckCircle, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import LiveVideoSession from '@/components/video/LiveVideoSession';
import SpiritualGuidanceChat from '@/components/ai/SpiritualGuidanceChat';
import { CommunityHub } from '@/components/community/CommunityHub';
import { LiveSessionsHub } from '@/components/live/LiveSessionsHub';
import { OrganizationsManagement } from '@/components/organizations/OrganizationsManagement';
import { EventCalendar } from '@/components/events/EventCalendar';

// Shared components
import { DASHBOARD_VIEWS } from '@/lib/constants/dashboardViews';
import { ViewRouter } from '@/components/shared/ViewRouter';
import { DashboardSectionHeader } from '@/components/shared/headers/DashboardSectionHeader';
import { ViewHeader } from '@/components/shared/headers/ViewHeader';
import { EventListPopoverCard, type EventListItem } from '@/components/shared/EventListPopoverCard';
import { StatCard } from '@/components/shared/StatCard';
import { useDashboardView } from '@/hooks/useDashboardView';

// Custom hooks
import { useDashboardStats, useEventMutations } from '@/hooks/useDashboardData';
import { useEventQueries } from '@/hooks/useEventQueries';

// Utility functions
import { canJoinEvent, isEventOngoing, isEventCompleted } from '@/utils/eventUtils';

// Event components
import { RegisteredEventsCard } from '@/components/dashboard/RegisteredEventsCard';

// Event type definitions
type EventWithRegistration = {
  id: string;
  title: string;
  start_datetime: string;
  end_datetime: string;
  livekit_room_id: string | null;
  is_live: boolean;
  event_type: string;
  created_by: string;
  registration_required: boolean;
  registered_by_current_user: boolean;
  registration_count: number;
};

// Badge component for event status
const EventStatusBadge = ({ event }: { event: EventWithRegistration }) => {
  const isEventCompleted = new Date(event.end_datetime) < new Date();

  return (
    <div className="flex items-center gap-2 mb-2">
      {/* Unregistered Badge - for events that don't require registration */}
      {!event.registration_required && (
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary dark:bg-primary/20">
          <CheckCircle className="w-3 h-3 mr-1" />
          No Registration Required
        </span>
      )}

      {/* Event Closed Badge - for completed events */}
      {isEventCompleted && (
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-destructive/10 text-destructive dark:bg-destructive/20">
          <Clock className="w-3 h-3 mr-1" />
          Event Closed
        </span>
      )}
    </div>
  );
};

// Example: How to display events with badges
const EventListWithBadges = ({ events }: { events: EventWithRegistration[] }) => {
  return (
    <div className="space-y-3">
      {events.map((event) => {
        const isEventCompleted = new Date(event.end_datetime) < new Date();
        const isOngoing = new Date(event.start_datetime) <= new Date() && new Date() <= new Date(event.end_datetime);

        return (
          <div key={event.id} className="p-4 border rounded-lg bg-card hover:shadow-gentle transition-gentle">
            {/* Status Badges */}
            <EventStatusBadge event={event} />

            {/* Event Title and Info */}
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <h4 className="font-medium text-sm">{event.title}</h4>
                <p className="text-xs text-muted-foreground">
                  {new Date(event.start_datetime).toLocaleDateString()} •
                  {new Date(event.start_datetime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
                <p className="text-xs text-muted-foreground">
                  {event.registration_count} registered
                </p>
              </div>

              {/* Action Button */}
              <div className="flex items-center gap-2">
                {isEventCompleted ? (
                  <span className="text-destructive text-xs font-medium">
                    Event Ended
                  </span>
                ) : isOngoing ? (
                  <Button size="sm" variant="default">
                    Join Live
                  </Button>
                ) : (
                  <span className="text-primary text-xs font-medium">
                    Upcoming
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

type OngoingEvent = {
  id: string;
  title: string;
  start_datetime: string;
  end_datetime: string;
  event_type: string;
  livekit_room_id: string | null;
  is_private: boolean;
  registration_required: boolean;
  created_by: string;
  registered_by_current_user: boolean;
  registration_count: number;
};

interface DevoteeDashboardProps {
  onNavigateFromNotification?: (view: string, data?: Record<string, unknown>) => void;
}

const DevoteeDashboard = ({ onNavigateFromNotification }: DevoteeDashboardProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { currentView, goToView } = useDashboardView(DASHBOARD_VIEWS.DEVOTEE);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [activeSessionTitle, setActiveSessionTitle] = useState<string>('');
  const [ongoingOpen, setOngoingOpen] = useState(false);
  const [upcomingOpen, setUpcomingOpen] = useState(false);

  // Use custom hooks for data fetching
  const { todayStats, recentSession, nextEvent, myQuestions } = useDashboardStats();
  const {
    registeredEventsCount,
    upcomingEventsCount,
    registeredEventsDetails,
    ongoingEventsDetails,
    upcomingEventsDetails,
  } = useEventQueries();
  const { registerMutation, unregisterMutation } = useEventMutations();
  
  // Memoize handlers to prevent unnecessary re-renders
  const handleJoinSession = React.useCallback((sessionId: string, title: string) => {
    setActiveSessionId(sessionId);
    setActiveSessionTitle(title);
    goToView(DASHBOARD_VIEWS.DEVOTEE.LIVE_SESSION);
  }, [goToView]);
  
  const handleNavigateToSession = React.useCallback((roomId: string) => {
    navigate(`/session/${roomId}`);
  }, [navigate]);

  // Handle navigation from notifications
  const handleNavigateFromNotification = React.useCallback((view: string, data?: Record<string, unknown>) => {
    if (view === 'live-session' && data?.sessionId && typeof data.sessionId === 'string') {
      setActiveSessionId(data.sessionId);
      setActiveSessionTitle(typeof data.title === 'string' ? data.title : 'Live Session');
      goToView(DASHBOARD_VIEWS.DEVOTEE.LIVE_SESSION);
    }
  }, [goToView]);
  
  React.useEffect(() => {
    if (onNavigateFromNotification) {
      // Optional: Auto-navigate if needed
    }
  }, [onNavigateFromNotification]);

  // Memoize view components to prevent unnecessary re-renders
  const liveSessionView: React.ReactNode = React.useMemo(() => (
    <LiveVideoSession
      sessionId={activeSessionId}
      userRole="devotee"
      onLeave={() => goToView(DASHBOARD_VIEWS.DEVOTEE.DASHBOARD)}
      sessionTitle={activeSessionTitle}
    />
  ), [activeSessionId, activeSessionTitle, goToView]);

  const aiGuidanceView: React.ReactNode = React.useMemo(() => (
    <div className="space-y-6">
      <ViewHeader title="AI Spiritual Guidance" onBack={() => goToView(DASHBOARD_VIEWS.DEVOTEE.DASHBOARD)} backPosition="right" backButtonLabel="Back to Dashboard" />
      <SpiritualGuidanceChat context="Devotee seeking spiritual guidance" />
    </div>
  ), [goToView]);

  const organizationsView: React.ReactNode = React.useMemo(() => (
    <div className="space-y-6">
      <OrganizationsManagement
        onBack={() => goToView(DASHBOARD_VIEWS.DEVOTEE.DASHBOARD)}
        userRole="seeker"
      />
    </div>
  ), [goToView]);

  const communityHubView: React.ReactNode = React.useMemo(() => (
    <CommunityHub onBack={() => goToView(DASHBOARD_VIEWS.DEVOTEE.DASHBOARD)} />
  ), [goToView]);

  const liveHubView: React.ReactNode = React.useMemo(() => (
    <LiveSessionsHub
      onBack={() => goToView(DASHBOARD_VIEWS.DEVOTEE.DASHBOARD)}
      onJoinSession={handleJoinSession}
      onViewDetails={(id) => {/* View details deprecated */}}
    />
  ), [goToView, handleJoinSession]);

  const calendarView: React.ReactNode = React.useMemo(() => (
    <div className="space-y-6">
      <ViewHeader 
        title="Spiritual Events & Calendar"
        backPosition="right"
        backButtonLabel="Back to Dashboard"
        onBack={() => goToView(DASHBOARD_VIEWS.DEVOTEE.DASHBOARD)}
      />
      <EventCalendar />
    </div>
  ), [goToView]);

  const MainDashboardView = () => (
    <div className="space-y-3">
      <DashboardSectionHeader
        icon={<MessageCircle className="h-5 w-5 text-primary" />}
        title="Devotee Dashboard"
        description="Your Spiritual Journey & Activities"
      />

      {/* Statistics Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* Registered Events Card */}
        <RegisteredEventsCard
          registeredEventsCount={registeredEventsCount}
          registeredEventsDetails={registeredEventsDetails}
          unregisterMutation={unregisterMutation}
          onNavigateToSession={handleNavigateToSession}
        />


        {/* Ongoing Events - Hover Popover */}
        <EventListPopoverCard
          title="Ongoing Events"
          icon={<Video className="h-4 w-4 text-muted-foreground" />}
          count={ongoingEventsDetails?.length || 0}
          subtitle="This week"
          popoverTitle="Events Happening This Week"
          emptyMessage="No events this week"
          events={(ongoingEventsDetails ?? []) as EventListItem[]}
          popoverAlign="center"
          open={ongoingOpen}
          onOpenChange={setOngoingOpen}
          renderAction={(event, close) => {
            const isRegistered = event.registered_by_current_user as boolean;
            const canJoin = event.livekit_room_id && (!event.registration_required || isRegistered);
            return canJoin ? (
              <Button size="sm" variant="default" className="ml-2" onClick={() => { navigate(`/session/${event.livekit_room_id as string}`); close(); }}>
                Join
              </Button>
            ) : (event.registration_required as boolean) && !isRegistered ? (
              <Button size="sm" variant="outline" disabled className="ml-2">Join</Button>
            ) : null;
          }}
        />

        {/* Upcoming Events - Hover Popover */}
        <EventListPopoverCard
          title="Upcoming Events"
          icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
          count={upcomingEventsCount}
          subtitle="Future spiritual events"
          popoverTitle="Your Upcoming Events"
          emptyMessage="No upcoming events"
          events={(upcomingEventsDetails ?? []) as EventListItem[]}
          popoverAlign="end"
          open={upcomingOpen}
          onOpenChange={setUpcomingOpen}
          showYear={true}
          renderAction={(event, close) => {
            const isOngoing = isEventOngoing(event as any);
            const isCompleted = isEventCompleted(event as any);
            const canJoinNow = canJoinEvent(event as any);
            const canJoin = event.livekit_room_id && canJoinNow && !isOngoing && !isCompleted;
            const needsRegister = !event.registered_by_current_user && event.registration_required && !isOngoing && !isCompleted;
            const isEventCreator = user?.id === (event.created_by as string);
            const canStartSession = isEventCreator;
            const eventTimeReached = new Date(event.start_datetime) <= new Date();
            const canStartNow = canStartSession && eventTimeReached;
            const showClosedMessage = !isEventCreator && event.registration_required && !event.registered_by_current_user;
            return (
              <div className="flex items-center gap-1">
                {(isOngoing || isCompleted) ? (
                  <Button size="sm" disabled className="ml-2">
                    {isOngoing ? 'Ongoing' : 'Completed'}
                  </Button>
                ) : showClosedMessage ? (
                  <div className="text-destructive whitespace-nowrap text-xs font-medium">Event Closed</div>
                ) : canStartSession ? (
                  <Button size="sm" variant="default" disabled={!canStartNow} onClick={() => { navigate(`/session/${event.livekit_room_id as string}`); close(); }}>
                    {canStartNow ? 'Start Session' : 'Waiting'}
                  </Button>
                ) : canJoin ? (
                  <>
                    <Button size="sm" variant="default" onClick={() => { navigate(`/session/${event.livekit_room_id as string}`); close(); }}>Join</Button>
                    {needsRegister && (
                      <Button size="sm" variant="outline" onClick={() => { goToView(DASHBOARD_VIEWS.DEVOTEE.CALENDAR); close(); }}>Register</Button>
                    )}
                  </>
                ) : needsRegister ? (
                  <Button size="sm" variant="default" onClick={() => { goToView(DASHBOARD_VIEWS.DEVOTEE.CALENDAR); close(); }}>Register</Button>
                ) : (
                  <Button size="sm" disabled className="bg-orange-500 text-white ml-2">Waiting</Button>
                )}
              </div>
            );
          }}
        />
        <StatCard
          title="Questions Asked"
          icon={<MessageCircle className="h-4 w-4 text-muted-foreground" />}
          count={(myQuestions.data?.pending || 0) + (myQuestions.data?.answered || 0)}
          subtitle="Total questions you've asked"
          onClick={() => goToView(DASHBOARD_VIEWS.DEVOTEE.COMMUNITY_HUB)}
        />
      </div>



      {/* Management Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 -mx-2">
        {/* Session management card removed - feature deprecated */}
        <Card
          className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer"
          onClick={() => goToView(DASHBOARD_VIEWS.DEVOTEE.CALENDAR)}
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              Events
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Browse spiritual events, register, and view your participation history
            </p>
            <Button variant="sacred" className="w-full">
              Explore Events
            </Button>
          </CardContent>
        </Card>

        <Card
          className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer"
          onClick={() => goToView(DASHBOARD_VIEWS.DEVOTEE.ORGANIZATIONS)}
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              Organizations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Browse organizations<br/>and find teachers
            </p>
            <Button variant="sacred" className="w-full">
              Browse Organizations
            </Button>
          </CardContent>
        </Card>

        <Card
          className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer"
          onClick={() => goToView(DASHBOARD_VIEWS.DEVOTEE.COMMUNITY_HUB)}
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Community
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Connect with fellow seekers and participate in discussions
            </p>
            <Button variant="sacred" className="w-full">
              Visit Community
            </Button>
          </CardContent>
        </Card>

        <Card
          className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer"
          onClick={() => goToView(DASHBOARD_VIEWS.DEVOTEE.LIVE_HUB)}
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Video className="h-5 w-5 text-primary" />
              Live & Events
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Join live sessions and upcoming spiritual events
            </p>
            <Button variant="sacred" className="w-full">
              View Live Sessions
            </Button>
          </CardContent>
        </Card>

        <Card
          className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer"
          onClick={() => goToView(DASHBOARD_VIEWS.DEVOTEE.AI_GUIDANCE)}
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-primary" />
              AI Guidance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Get personalized spiritual guidance and wisdom
            </p>
            <Button variant="sacred" className="w-full">
              Start Conversation
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Your Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Questions Asked</span>
                <span className="font-semibold">{(myQuestions.data?.pending || 0) + (myQuestions.data?.answered || 0)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Answers Received</span>
                <span className="font-semibold">{myQuestions.data?.answered || 0}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Pending Answers</span>
                <span className="font-semibold">{myQuestions.data?.pending || 0}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );

  // Define views object for ViewRouter
  const views: Record<string, React.ReactNode> = {
    [DASHBOARD_VIEWS.DEVOTEE.DASHBOARD]: <MainDashboardView />,
    [DASHBOARD_VIEWS.DEVOTEE.LIVE_SESSION]: liveSessionView,
    [DASHBOARD_VIEWS.DEVOTEE.AI_GUIDANCE]: aiGuidanceView,
    [DASHBOARD_VIEWS.DEVOTEE.ORGANIZATIONS]: organizationsView,
    [DASHBOARD_VIEWS.DEVOTEE.COMMUNITY_HUB]: communityHubView,
    [DASHBOARD_VIEWS.DEVOTEE.LIVE_HUB]: liveHubView,
    [DASHBOARD_VIEWS.DEVOTEE.CALENDAR]: calendarView,
  };

  return (
    <ViewRouter
      views={views}
      currentView={currentView}
      onViewChange={goToView}
      defaultView={DASHBOARD_VIEWS.DEVOTEE.DASHBOARD}
    />
  );
};

export default DevoteeDashboard;
