import React, { useState, startTransition } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Users, MessageSquare, Book, Video, Search, Bell, Calendar, TrendingUp, CheckCircle, ArrowLeft, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/auth/AuthContext';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import SessionScheduler from '@/components/video/SessionScheduler';
import { EventCalendar } from '@/components/events/EventCalendar';
import { EventForm } from '@/components/events/EventForm';
import ScriptureAssistant from '@/components/ai/ScriptureAssistant';
import { SessionRequestsList } from '@/components/sessions/SessionRequestsList';
import { CommunityHub } from '@/components/community/CommunityHub';
import { OrganizationsManagement } from '@/components/organizations/OrganizationsManagement';
import { DASHBOARD_VIEWS } from '@/lib/constants/dashboardViews';
import { ViewRouter } from '@/components/shared/ViewRouter';
import { DashboardSectionHeader } from '@/components/shared/headers/DashboardSectionHeader';
import { ViewHeader } from '@/components/shared/headers/ViewHeader';
import { StatCard } from '@/components/shared/StatCard';
import { EventListPopoverCard, type EventListItem } from '@/components/shared/EventListPopoverCard';
import { useDashboardView } from '@/hooks/useDashboardView';

interface SwamiDashboardProps {
  onNavigateFromNotification?: (view: string, data?: any) => void;
}

const SwamiDashboard = ({ onNavigateFromNotification }: SwamiDashboardProps) => {
  const { user } = useAuth();
  const { currentView, goToView, goToDefault } = useDashboardView(DASHBOARD_VIEWS.SWAMI);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [ongoingOpen, setOngoingOpen] = useState(false);
  const [upcomingOpen, setUpcomingOpen] = useState(false);

  console.log('SwamiDashboard: Component rendered for user:', user?.id, 'currentView:', currentView);

  // Check if user is swamiji (swamiji role cannot create events)
  const { data: userRole } = useQuery({
    queryKey: ['user-role', user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .single();
      console.log('SwamiDashboard: User role:', data?.role);
      return data?.role || null;
    },
    enabled: !!user,
  });

  // Fetch Swami metrics
  const { data: swamiStats } = useQuery({
    queryKey: ['swami-stats', user?.id],
    queryFn: async () => {
      if (!user) return null;

      console.log('SwamiDashboard: Fetching stats for user:', user.id);

      // Get swami's organization
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('user_id', user.id)
        .single();

      console.log('SwamiDashboard: User profile:', profile);

      const organizationId = profile?.organization_id;

      // Get events for this swamiji in their organization
      const { data: swamijEvents } = await supabase
        .from('events')
        .select('id')
        .eq('organization_id', organizationId)
        .eq('created_by', user.id);

      console.log('SwamiDashboard: Swami events:', swamijEvents);

      const eventIds = swamijEvents?.map(e => e.id) || [];

      // Calculate date range for this week (Sunday to Saturday)
      const now = new Date();
      const dayOfWeek = now.getDay();
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - dayOfWeek);
      startOfWeek.setHours(0, 0, 0, 0);
      
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 7);
      endOfWeek.setHours(23, 59, 59, 999);
      
      const startOfWeekISO = startOfWeek.toISOString();
      const endOfWeekISO = endOfWeek.toISOString();

      // Ongoing sessions (events in organization or created by user that are ongoing or starting within 10 minutes)
      let countQuery = supabase
        .from('events')
        .select('id', { count: 'exact', head: true })
        .lte('start_datetime', new Date(now.getTime() + 10 * 60 * 1000).toISOString())
        .gt('end_datetime', now.toISOString());

      if (organizationId) {
        countQuery = countQuery.eq('organization_id', organizationId);
      } else {
        countQuery = countQuery.eq('created_by', user.id);
      }

      const [seekersResult, pendingRequestsResult, ongoingSessionsResult, upcomingSessionsResult, questionsResult, totalQuestionsResult] = await Promise.all([
        // Total seekers connected (unique users who registered for Swamiji's events)
        eventIds.length > 0
          ? supabase
              .from('event_registrations')
              .select('user_id', { count: 'exact', head: true })
              .in('event_id', eventIds)
          : Promise.resolve({ count: 0 }),
        // Pending private session requests
        supabase
          .from('private_sessions')
          .select('id', { count: 'exact', head: true })
          .eq('swami_id', user.id)
          .eq('status', 'pending'),
        // Ongoing sessions (events in organization or created by user)
        countQuery,
        // Upcoming sessions (starting 10 minutes from now, all events in organization)
        supabase
          .from('events')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', organizationId)
          .gte('start_datetime', new Date(now.getTime() + 10 * 60 * 1000).toISOString()),
      // Pending questions today - assigned to this Swamiji
      supabase
        .from('questions')
        .select('id', { count: 'exact', head: true })
        .eq('swamiji_id', user.id)
        .eq('status', 'pending')
        .gte('created_at', new Date(new Date().setHours(0, 0, 0, 0)).toISOString()),
      // Total questions answered - by this Swamiji
      supabase
        .from('questions')
        .select('id', { count: 'exact', head: true })
        .eq('swamiji_id', user.id)
        .eq('status', 'answered'),
      ]);

      return {
        totalSeekers: seekersResult.count || 0,
        pendingRequests: pendingRequestsResult.count || 0,
        ongoingSessions: ongoingSessionsResult.count || 0,
        upcomingSessions: upcomingSessionsResult.count || 0,
        pendingQuestions: questionsResult.count || 0,
        answeredQuestions: totalQuestionsResult.count || 0,
      };
    },
    enabled: !!user,
    refetchInterval: 30000,
    initialData: {
      totalSeekers: 0,
      pendingRequests: 0,
      ongoingSessions: 0,
      upcomingSessions: 0,
      pendingQuestions: 0,
      answeredQuestions: 0,
    },
  });

  console.log('SwamiDashboard: Swami stats:', swamiStats);

  // Fetch ongoing sessions details (for hover popover)
  const { data: ongoingSessionsList = [] } = useQuery({
    queryKey: ['swami-ongoing-sessions', user?.id],
    queryFn: async () => {
      if (!user) return [];

      // Get swami's organization
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('user_id', user.id)
        .single();

      const organizationId = profile?.organization_id;

      // If no organization, fall back to events created by the user
      // const orgFilter = organizationId ? `organization_id.eq.${organizationId}` : '';
      // const userFilter = `created_by.eq.${user.id}`;
      // const orCondition = orgFilter ? `${orgFilter},${userFilter}` : userFilter;
      const orCondition = `created_by.eq.${user.id}`;
      const now = new Date();

      console.log('SwamiDashboard: Query condition:', orCondition);
      // Include sessions that started up to 10 minutes ago OR are within 10 minutes of starting
      const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000);
      const tenMinutesFromNow = new Date(now.getTime() + 10 * 60 * 1000);
      
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay());
      weekStart.setHours(0, 0, 0, 0);
      
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 7);
      weekEnd.setHours(23, 59, 59, 999);

      console.log('SwamiDashboard: Fetching ongoing sessions for user:', user.id, 'organization:', organizationId);

      // Get events that are currently ongoing or starting within 10 minutes from now and not yet completed
      let query = supabase
        .from('events')
        .select('id, title, start_datetime, end_datetime, event_type, livekit_room_id')
        .lte('start_datetime', tenMinutesFromNow.toISOString())
        .gt('end_datetime', now.toISOString())
        .order('start_datetime', { ascending: true })
        .limit(10);

      if (organizationId) {
        query = query.eq('organization_id', organizationId);
      } else {
        query = query.eq('created_by', user.id);
      }

      const { data: events } = await query;

      console.log('SwamiDashboard: Ongoing sessions result:', events);

      return events || [];
    },
    enabled: !!user,
    initialData: [],
  });

  // Fetch upcoming sessions details (for hover popover)
  const { data: upcomingSessionsList = [] } = useQuery({
    queryKey: ['swami-upcoming-sessions', user?.id],
    queryFn: async () => {
      if (!user) return [];

      // Get swami's organization
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('user_id', user.id)
        .single();

      const organizationId = profile?.organization_id;

      // Get events starting from now onwards in the organization
      const now = new Date();
      const nowISO = now.toISOString();
      
      console.log('SwamiDashboard: Fetching upcoming sessions for user:', user.id, 'organization:', organizationId, 'from:', nowISO);
      
      const { data: events } = await supabase
        .from('events')
        .select('id, title, start_datetime, end_datetime, livekit_room_id')
        .eq('organization_id', organizationId)
        .gte('start_datetime', nowISO)
        .order('start_datetime', { ascending: true })
        .limit(50);

      console.log('SwamiDashboard: Upcoming sessions result:', events);

      return events || [];
    },
    enabled: !!user,
    initialData: [],
  });

  // Handle navigation from notifications
  React.useEffect(() => {
    if (onNavigateFromNotification) {
      // Optional: Auto-navigate if needed
    }
  }, [onNavigateFromNotification]);

  const handleNavigateFromNotification = (view: string, data?: any) => {
    switch (view) {
      case 'session-requests':
        goToView(DASHBOARD_VIEWS.SWAMI.SESSION_REQUESTS);
        break;
      case 'events':
        // Navigate to events view if added
        break;
      case 'questions':
        goToView(DASHBOARD_VIEWS.SWAMI.QUESTIONS);
        break;
      default:
        break;
    }
  };

  const handleJoinSession = (sessionId: string, sessionTitle: string) => {
    // Navigate to the proper Session page instead of using old LiveVideoSession
    navigate(`/session/${sessionId}`);
  };

  // View component functions
  const ScheduleSessionView = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Schedule New Event</h2>
        <Button variant="outline" onClick={() => goToView(DASHBOARD_VIEWS.SWAMI.DASHBOARD)}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>
      </div>
      <SessionScheduler onSessionCreated={() => goToView(DASHBOARD_VIEWS.SWAMI.MY_SESSIONS)} />
    </div>
  );

  const MySessionsView = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">My Sessions</h2>
        <div className="flex items-center gap-2">
          {/* Create Event - Disabled for Swamiji role */}
          {userRole !== 'swamiji' && (
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-3 w-3 mr-1" />
                  Create Event
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] p-0 overflow-hidden">
                <div className="bg-orange-500 text-white py-2 px-6">
                  <h2 className="text-lg font-bold">Create New Event</h2>
                </div>
                <div className="px-6 py-2 overflow-y-auto max-h-[calc(90vh-60px)]">
                  <EventForm
                    onSuccess={() => {
                      setIsCreateDialogOpen(false);
                      startTransition(() => {
                        void queryClient.invalidateQueries({ queryKey: ['events'] });
                        void queryClient.invalidateQueries({ queryKey: ['private-sessions'] });
                      });
                    }}
                  />
                </div>
              </DialogContent>
            </Dialog>
          )}
          <Button variant="outline" onClick={() => goToView(DASHBOARD_VIEWS.SWAMI.DASHBOARD)}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>
      <EventCalendar />
    </div>
  );

  const EventManagementView = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Event Management</h2>
        <Button variant="outline" onClick={() => goToView(DASHBOARD_VIEWS.SWAMI.DASHBOARD)}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>
      </div>
      <EventCalendar />
    </div>
  );

  const AiAssistantView = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">AI Scripture Assistant</h2>
        <Button variant="outline" onClick={() => goToView(DASHBOARD_VIEWS.SWAMI.DASHBOARD)}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>
      </div>
      <ScriptureAssistant context="Swami guidance and teaching assistance" />
    </div>
  );

  const SessionRequestsView = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Session Requests</h2>
        <Button variant="outline" onClick={() => goToView(DASHBOARD_VIEWS.SWAMI.DASHBOARD)}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>
      </div>
      <SessionRequestsList userRole="swamiji" />
    </div>
  );

  const QuestionsView = () => (
    <CommunityHub onBack={() => goToView(DASHBOARD_VIEWS.SWAMI.DASHBOARD)} userRole="swamiji" />
  );

  const OrganizationsView = () => (
    <OrganizationsManagement
      onBack={() => goToView(DASHBOARD_VIEWS.SWAMI.DASHBOARD)}
      userRole="swamiji"
    />
  );

  const MainDashboardView = () => (
    <div className="space-y-3">
      <DashboardSectionHeader
        icon={<Book className="h-5 w-5 text-primary" />}
        title="Swami Dashboard"
        description="Guide devotees on their spiritual journey"
      />

      {/* Statistics Grid - Org-specific */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Events"
          icon={<Calendar className="h-4 w-4 text-muted-foreground" />}
          count={swamiStats?.events || 0}
          subtitle="All org events"
          onClick={() => goToView(DASHBOARD_VIEWS.SWAMI.EVENT_MANAGEMENT)}
        />

        <EventListPopoverCard
          title="Ongoing Events"
          icon={<Video className="h-4 w-4 text-muted-foreground" />}
          count={swamiStats?.ongoingEvents || 0}
          subtitle="Currently happening"
          popoverTitle="Ongoing Events"
          emptyMessage="No ongoing events"
          events={(ongoingSessionsList ?? []) as EventListItem[]}
          popoverAlign="start"
          open={ongoingOpen}
          onOpenChange={setOngoingOpen}
          renderAction={(session, close) => {
            const sessionStartTime = new Date(session.start_datetime);
            const sessionEndTime = new Date(session.end_datetime as string);
            const currentTime = new Date();
            const isOngoing = currentTime >= sessionStartTime && currentTime <= sessionEndTime;
            const timeUntilStart = sessionStartTime.getTime() - currentTime.getTime();
            const minutesUntilStart = timeUntilStart / (1000 * 60);
            const canStart = isOngoing || minutesUntilStart <= 10;
            return (session.livekit_room_id as string) ? (
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white ml-2"
                disabled={!canStart}
                onClick={() => { navigate(`/session/${session.livekit_room_id as string}`); close(); }}
              >
                {isOngoing ? 'Join' : canStart ? 'Start' : 'Waiting'}
              </Button>
            ) : null;
          }}
        />

        <EventListPopoverCard
          title="Upcoming Events"
          icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
          count={swamiStats?.upcomingEvents || 0}
          subtitle="Future org events"
          popoverTitle="Upcoming Events"
          emptyMessage="No upcoming events"
          events={(upcomingSessionsList ?? []) as EventListItem[]}
          popoverAlign="center"
          open={upcomingOpen}
          onOpenChange={setUpcomingOpen}
          showYear={true}
          renderAction={(session, close) => (session.livekit_room_id as string) ? (
            <Button
              size="sm"
              className="bg-green-600 hover:bg-green-700 text-white ml-2"
              onClick={() => { navigate(`/session/${session.livekit_room_id as string}`); close(); }}
            >
              Start
            </Button>
          ) : null}
        />

        <StatCard
          title="Questions Asked"
          icon={<MessageSquare className="h-4 w-4 text-muted-foreground" />}
          count={(swamiStats?.pendingQuestions || 0) + (swamiStats?.answeredQuestions || 0)}
          subtitle="Total questions you've answered"
          onClick={() => goToView(DASHBOARD_VIEWS.SWAMI.QUESTIONS)}
        />
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 -mx-2">
        {/* My Events & Sessions OR Event Management based on role */}
        {userRole === 'swamiji' ? (
          <Card
            className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer"
            onClick={() => goToView(DASHBOARD_VIEWS.SWAMI.EVENT_MANAGEMENT)}
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Video className="h-5 w-5 text-primary" />
                Event Management
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
                Manage and oversee all events and sessions
              </p>
              <Button variant="sacred" className="w-full">
                Manage Events
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card
            className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer"
            onClick={() => goToView(DASHBOARD_VIEWS.SWAMI.MY_SESSIONS)}
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Video className="h-5 w-5 text-primary" />
                My Events & Sessions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
                View all your events and 1-1 sessions scheduled with seekers
              </p>
              <Button variant="sacred" className="w-full">
                Manage Sessions
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Session Requests - Hidden for Swamiji role */}
        {userRole !== 'swamiji' && (
          <Card
            className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer"
            onClick={() => goToView(DASHBOARD_VIEWS.SWAMI.SESSION_REQUESTS)}
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-primary" />
                Session Requests
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
                Review and accept session requests from seekers
              </p>
              <Button variant="sacred" className="w-full">
                View Requests
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Create Events - Disabled for Swamiji role */}

        {/* Questions */}
        <Card
          className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer"
          onClick={() => goToView(DASHBOARD_VIEWS.SWAMI.QUESTIONS)}
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              Questions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Answer questions from seekers with AI guidance
            </p>
            <Button variant="sacred" className="w-full">
              View Questions
            </Button>
          </CardContent>
        </Card>

        {/* AI Scripture Assistant */}
        <Card
          className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer"
          onClick={() => goToView(DASHBOARD_VIEWS.SWAMI.AI_ASSISTANT)}
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Book className="h-5 w-5 text-primary" />
              AI Scripture Assistant
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Get AI-powered scripture guidance for teaching and mentoring
            </p>
            <Button variant="sacred" className="w-full">
              Open Assistant
            </Button>
          </CardContent>
        </Card>

        {/* Find Organizations */}
        <Card
          className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer"
          onClick={() => goToView(DASHBOARD_VIEWS.SWAMI.ORGANIZATIONS)}
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-5 w-5 text-primary" />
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
      </div>
    </div>
  );

  // Define views object for ViewRouter
  const views = {
    [DASHBOARD_VIEWS.SWAMI.DASHBOARD]: <MainDashboardView />,
    [DASHBOARD_VIEWS.SWAMI.SCHEDULE_SESSION]: <ScheduleSessionView />,
    [DASHBOARD_VIEWS.SWAMI.MY_SESSIONS]: <MySessionsView />,
    [DASHBOARD_VIEWS.SWAMI.EVENT_MANAGEMENT]: <EventManagementView />,
    [DASHBOARD_VIEWS.SWAMI.AI_ASSISTANT]: <AiAssistantView />,
    [DASHBOARD_VIEWS.SWAMI.QUESTIONS]: <QuestionsView />,
    [DASHBOARD_VIEWS.SWAMI.SESSION_REQUESTS]: <SessionRequestsView />,
    [DASHBOARD_VIEWS.SWAMI.ORGANIZATIONS]: <OrganizationsView />,
  };

  return (
    <ViewRouter
      views={views}
      currentView={currentView}
      onViewChange={goToView}
      defaultView={DASHBOARD_VIEWS.SWAMI.DASHBOARD}
    />
  );
};

export default SwamiDashboard;