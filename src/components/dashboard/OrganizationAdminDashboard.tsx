import React, { useState, startTransition, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/auth/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Users, Calendar, Video, TrendingUp, Building, Settings, MessageSquare, ArrowLeft, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogTrigger, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { EventCalendar } from '@/components/events/EventCalendar';
import { EventForm } from '@/components/events/EventForm';
import { OrganizationProfile } from '@/components/organizations/OrganizationProfile';
import { MemberManagement } from '@/components/organizations/MemberManagement';
import { SessionMonitoring } from '@/components/organizations/SessionMonitoring';
import { CreateInstantSession } from '@/components/sessions/CreateInstantSession';
import { OrganizationAnalytics } from '@/components/organizations/OrganizationAnalytics';
import { PlatformSettings } from '@/components/organizations/PlatformSettings';
import { CommunityHub } from '@/components/community/CommunityHub';
import { canJoinEvent, isEventOngoing, isEventCompleted } from '@/utils/eventUtils';
// SessionRequestManagement removed - using new session tables
import { QuestionManagement } from '@/components/organizations/QuestionManagement';
import { DASHBOARD_VIEWS } from '@/lib/constants/dashboardViews';
import { ViewRouter } from '@/components/shared/ViewRouter';
import { DashboardSectionHeader } from '@/components/shared/headers/DashboardSectionHeader';
import { ViewHeader } from '@/components/shared/headers/ViewHeader';
import { StatCard } from '@/components/shared/StatCard';
import { EventListPopoverCard, type EventListItem } from '@/components/shared/EventListPopoverCard';
import { useDashboardView } from '@/hooks/useDashboardView';

interface OrganizationAdminDashboardProps {
  onNavigateFromNotification?: (view: string, data?: Record<string, unknown>) => void;
}

export function OrganizationAdminDashboard({ onNavigateFromNotification }: OrganizationAdminDashboardProps) {
  const { user } = useAuth();
  const { currentView, goToView, goToDefault } = useDashboardView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [upcomingEventsOpen, setUpcomingEventsOpen] = useState(false);
  const [ongoingEventsOpen, setOngoingEventsOpen] = useState(false);
  const [shareEventId, setShareEventId] = useState<string | undefined>();

  const { data: shareEventDetails, isLoading: isShareEventLoading } = useQuery({
    queryKey: ['org-admin-share-event-details', shareEventId],
    queryFn: async () => {
      if (!shareEventId) return null;
      const { data, error } = await supabase
        .from('events')
        .select('id, title, livekit_room_id')
        .eq('id', shareEventId)
        .single();

      if (error) {
        console.error('[OrganizationAdminDashboard] Failed to fetch event details for sharing', error);
        return null;
      }

      return data;
    },
    enabled: !!shareEventId,
  });

  const shareEventLink = shareEventDetails?.livekit_room_id
    ? `${window.location.origin}/join/${shareEventDetails.livekit_room_id}`
    : '';

  // Handle navigation from notifications
  React.useEffect(() => {
    if (onNavigateFromNotification) {
      // Optional: Auto-navigate if needed
    }
  }, [onNavigateFromNotification]);

  const handleNavigateFromNotification = (view: string, data?: Record<string, unknown>) => {
    switch (view) {
      // session-requests view removed
      case 'events':
        goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.EVENTS);
        break;
      case 'questions':
        goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.QUESTION_MANAGEMENT);
        break;
      default:
        break;
    }
  };

  // Fetch organization details and stats
  const { data: orgData } = useQuery({
    queryKey: ['org-admin-data', user?.id],
    queryFn: async () => {
      if (!user) return null;

      // Get user's organization
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id, organizations(*)')
        .eq('user_id', user.id)
        .single();

      if (!profile?.organization_id) return null;

      const orgId = profile.organization_id;
      const today = new Date().toISOString().split('T')[0]; // Get today's date in YYYY-MM-DD format

      // First, get all swamiji user_ids from this organization
      const { data: orgSwamijis } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('organization_id', orgId);

      const swamijiIds = orgSwamijis?.map(p => p.user_id) || [];

      // Get organization statistics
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

      const [membersRes, eventsRes, todayQuestionsRes, todaySessionsRes, totalSessionsRes, ongoingEventsRes, upcomingEventsRes] = await Promise.all([
        // Total members
        supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', orgId),
        
        // Total events
        supabase
          .from('events')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', orgId),
        
        // Today's questions
        supabase
          .from('questions')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', orgId)
          .gte('created_at', `${today}T00:00:00`)
          .lte('created_at', `${today}T23:59:59`),
        
        // Today's sessions (from organization swamijis)
        // TODO: Update to query from events and private_sessions
        Promise.resolve({ count: 0 }),
        
        // Total completed sessions
        // TODO: Update to query from events and private_sessions
        Promise.resolve({ count: 0 }),

        // Ongoing events (currently ongoing or starting within 10 minutes)
        supabase
          .from('events')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', orgId)
          .lte('start_datetime', new Date(now.getTime() + 10 * 60 * 1000).toISOString())
          .gt('end_datetime', now.toISOString()),

        // Upcoming events after this week
        supabase
          .from('events')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', orgId)
          .gte('start_datetime', new Date(now.getTime() + 10 * 60 * 1000).toISOString()),
      ]);

      return {
        organization: profile.organizations,
        stats: {
          members: membersRes.count || 0,
          events: eventsRes.count || 0,
          sessions: totalSessionsRes.count || 0,
          todayQuestions: todayQuestionsRes.count || 0,
          todaySessions: todaySessionsRes.count || 0,
          ongoingEvents: ongoingEventsRes.count || 0,
          upcomingEvents: upcomingEventsRes.count || 0,
        },
      };
    },
    enabled: !!user,
  });

  // Fetch ongoing events details for popover (starting within 10 minutes)
  const { data: ongoingEventsList = [] } = useQuery({
    queryKey: ['org-admin-ongoing-events', orgData?.organization?.id],
    queryFn: async () => {
      if (!orgData?.organization?.id) return [];
      const now = new Date();
      const tenMinutesFromNow = new Date(now.getTime() + 10 * 60 * 1000);

      // Get events that are currently ongoing or starting within 10 minutes from now and not yet completed
      const { data: events } = await supabase
        .from('events')
        .select('id, title, start_datetime, end_datetime, event_type, livekit_room_id')
        .eq('organization_id', orgData.organization.id)
        .lte('start_datetime', tenMinutesFromNow.toISOString())
        .gt('end_datetime', now.toISOString())
        .order('start_datetime', { ascending: true })
        .limit(50);
      return events || [];
    },
    enabled: !!orgData?.organization?.id,
    // Pause polling while user is typing in the create-event dialog.
    refetchInterval: isCreateDialogOpen ? false : 30000,
  });

  // Fetch upcoming events details for popover (future events)
  const { data: upcomingEventsList = [] } = useQuery({
    queryKey: ['org-admin-upcoming-events', orgData?.organization?.id],
    queryFn: async () => {
      if (!orgData?.organization?.id) return [];
      
      const now = new Date();
      // Include events starting from 10 minutes after now (after ongoing window)
      const tenMinutesFromNow = new Date(now.getTime() + 10 * 60 * 1000);
      
      const { data: events } = await supabase
        .from('events')
        .select('id, title, start_datetime, end_datetime, event_type')
        .eq('organization_id', orgData.organization.id)
        .gte('start_datetime', tenMinutesFromNow.toISOString())
        .order('start_datetime', { ascending: true })
        .limit(50);
      return events || [];
    },
    enabled: !!orgData?.organization?.id,
  });

  // View component functions
  const ProfileView = useCallback(() => (
    <div className="space-y-6">
      <ViewHeader title="Organization Profile" onBack={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.DASHBOARD)} backPosition="right" backButtonLabel="Back to Dashboard" />
      {orgData?.organization?.id && (
        <OrganizationProfile organizationId={orgData.organization.id} />
      )}
    </div>
  ), [orgData?.organization?.id, goToView]);

  const EventsView = useCallback(() => {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Organization Events</h2>
          <div className="flex items-center gap-2">
            <Dialog open={isCreateDialogOpen} onOpenChange={(open) => {
              setIsCreateDialogOpen(open);
            }}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-3 w-3 mr-1" />
                  Create Event
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden">
                <DialogTitle className="bg-orange-500 text-white py-2 px-6 text-lg font-bold">
                  Create New Event
                </DialogTitle>
                <DialogDescription className="sr-only">
                  Create a new event for your organization
                </DialogDescription>
                <div className="px-6 py-4 space-y-4 max-h-[calc(90vh-60px)] overflow-y-auto">
                  <EventForm
                    onSuccess={(createdEventId) => {
                      setIsCreateDialogOpen(false);
                      if (createdEventId) {
                        setShareEventId(createdEventId);
                      }
                      // Use startTransition to make query invalidation non-urgent
                      startTransition(() => {
                        queryClient.invalidateQueries({ queryKey: ['events'] });
                        queryClient.invalidateQueries({ queryKey: ['org-admin-upcoming-events'] });
                        queryClient.invalidateQueries({ queryKey: ['org-admin-data'] });
                      });
                    }}
                    organizationId={orgData?.organization?.id}
                    useMultiSelect={true}
                  />
                </div>
              </DialogContent>
            </Dialog>
            <Button variant="outline" onClick={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.DASHBOARD)}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
          </div>
        </div>
        <EventCalendar />
      </div>
    );
  }, [orgData?.organization?.id, goToView, queryClient]);

  const MembersView = useCallback(() => (
    <div className="space-y-6">
      <ViewHeader title="Member Management" onBack={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.DASHBOARD)} backPosition="right" backButtonLabel="Back to Dashboard" />
      {orgData?.organization?.id && (
        <MemberManagement organizationId={orgData.organization.id} />
      )}
    </div>
  ), [orgData?.organization?.id, goToView]);

  const SessionsView = useCallback(() => (
    <div className="space-y-6">
      <ViewHeader title="Session Monitoring" onBack={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.DASHBOARD)} backPosition="right" backButtonLabel="Back to Dashboard" />
      {orgData?.organization?.id && (
        <SessionMonitoring organizationId={orgData.organization.id} />
      )}
    </div>
  ), [orgData?.organization?.id, goToView]);

  const AnalyticsView = useCallback(() => (
    <div className="space-y-6">
      <ViewHeader title="Organization Analytics" onBack={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.DASHBOARD)} backPosition="right" backButtonLabel="Back to Dashboard" />
      {orgData?.organization?.id && (
        <OrganizationAnalytics organizationId={orgData.organization.id} />
      )}
    </div>
  ), [orgData?.organization?.id, goToView]);

  const SettingsView = useCallback(() => (
    <div className="space-y-6">
      <ViewHeader title="Platform Settings" onBack={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.DASHBOARD)} backPosition="right" backButtonLabel="Back to Dashboard" />
      <PlatformSettings />
    </div>
  ), [goToView]);

  const QuestionsView = useCallback(() => (
    <CommunityHub onBack={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.DASHBOARD)} userRole="organization_admin" />
  ), [goToView]);

  const QuestionManagementView = useCallback(() => (
    <div className="space-y-6">
      <ViewHeader title="Question Management" onBack={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.DASHBOARD)} backPosition="right" backButtonLabel="Back to Dashboard" />
      <QuestionManagement />
    </div>
  ), [goToView]);

  const MainDashboardView = useCallback(() => (
    <div className="space-y-3 w-full overflow-hidden">
      <div className="flex items-center justify-between">
        <DashboardSectionHeader
          icon={<Building className="h-5 w-5 text-primary" />}
          title={`${orgData?.organization?.name || 'Organization'} Admin`}
          description="Manage your organization's activities"
        />
        <div className="flex items-center gap-2">
          <CreateInstantSession />
          <Button variant="outline" size="sm" onClick={() => navigate('/sessions')}>
            Manage Sessions
          </Button>
        </div>
      </div>

      {/* Statistics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
        <StatCard
          title="Total Users"
          icon={<Users className="h-4 w-4 text-muted-foreground" />}
          count={orgData?.stats.members || 0}
          subtitle="Organization users"
          onClick={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.MEMBERS)}
        />

        <StatCard
          title="Total Events"
          icon={<Calendar className="h-4 w-4 text-muted-foreground" />}
          count={orgData?.stats.events || 0}
          subtitle="All org events"
          onClick={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.EVENTS)}
        />

        <EventListPopoverCard
          title="Ongoing Events"
          icon={<Video className="h-4 w-4 text-muted-foreground" />}
          count={orgData?.stats.ongoingEvents || 0}
          subtitle="Currently happening"
          popoverTitle="Ongoing Events"
          emptyMessage="No ongoing events"
          events={ongoingEventsList as EventListItem[]}
          popoverAlign="start"
          open={ongoingEventsOpen}
          onOpenChange={setOngoingEventsOpen}
          renderAction={(event, close) => {
            const eventStartTime = new Date(event.start_datetime);
            const eventEndTime = new Date(event.end_datetime as string);
            const currentTime = new Date();
            const isOngoing = currentTime >= eventStartTime && currentTime <= eventEndTime;
            const timeUntilStart = eventStartTime.getTime() - currentTime.getTime();
            const minutesUntilStart = timeUntilStart / (1000 * 60);
            const canStart = isOngoing || minutesUntilStart <= 10;
            return (
              <Button
                size="sm"
                variant="default"
                className="ml-2 h-6 px-2"
                disabled={!canStart}
                onClick={() => {
                  if (event.livekit_room_id as string) {
                    navigate(`/session/${event.livekit_room_id as string}`);
                  } else {
                    goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.EVENTS);
                  }
                  close();
                }}
              >
                <Video className="h-3 w-3 mr-1" />
                {isOngoing ? 'Join' : canStart ? 'Start' : 'Waiting'}
              </Button>
            );
          }}
        />

        <EventListPopoverCard
          title="Upcoming Events"
          icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
          count={orgData?.stats.upcomingEvents || 0}
          subtitle="Future org events"
          popoverTitle="Upcoming Events"
          emptyMessage="No upcoming events"
          events={upcomingEventsList as EventListItem[]}
          popoverAlign="end"
          open={upcomingEventsOpen}
          onOpenChange={setUpcomingEventsOpen}
          renderAction={(event, close) => (
            <Button
              size="sm"
              variant="default"
              className="ml-2 h-6 px-2"
              disabled={isEventOngoing(event as any) || isEventCompleted(event as any) || !canJoinEvent(event as any)}
              onClick={() => {
                goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.EVENTS);
                close();
              }}
            >
              <Video className="h-3 w-3 mr-1" />
              {isEventOngoing(event as any) ? 'Ongoing' : isEventCompleted(event as any) ? 'Completed' : 'Start'}
            </Button>
          )}
        />
      </div>

      {/* Management Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 -mx-2">
        <Card className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer" onClick={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.EVENTS)}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              Event Management
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Create and manage organization events
            </p>
            <Button variant="sacred" className="w-full">
              Manage Events
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer" onClick={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.MEMBERS)}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Member Management
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              View and manage organization members
            </p>
            <Button variant="sacred" className="w-full">
              View Members
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer" onClick={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.ANALYTICS)}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Analytics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              View organization statistics
            </p>
            <Button variant="sacred" className="w-full">
              View Analytics
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer" onClick={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.SETTINGS)}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-primary" />
              Platform Settings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Configure organization settings
            </p>
            <Button variant="sacred" className="w-full">
              Manage Settings
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer" onClick={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.QUESTIONS)}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              Community Hub
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Manage questions and community discussions
            </p>
            <Button variant="sacred" className="w-full">
              Open Community Hub
            </Button>
          </CardContent>
        </Card>

        {orgData?.organization && (
          <Card className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer" onClick={() => goToView(DASHBOARD_VIEWS.ORGANIZATION_ADMIN.PROFILE)}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building className="h-5 w-5 text-primary" />
                Organization Profile
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
                View and edit your organization's information
              </p>
              <Button variant="sacred" className="w-full">
                Manage Profile
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  ), [orgData?.organization?.name, goToView]);

  // Define views object for ViewRouter - memoize to prevent remounting
  const views = React.useMemo(() => ({
    [DASHBOARD_VIEWS.ORGANIZATION_ADMIN.DASHBOARD]: <MainDashboardView />,
    [DASHBOARD_VIEWS.ORGANIZATION_ADMIN.PROFILE]: <ProfileView />,
    [DASHBOARD_VIEWS.ORGANIZATION_ADMIN.EVENTS]: <EventsView />,
    [DASHBOARD_VIEWS.ORGANIZATION_ADMIN.MEMBERS]: <MembersView />,
    [DASHBOARD_VIEWS.ORGANIZATION_ADMIN.SESSIONS]: <SessionsView />,
    [DASHBOARD_VIEWS.ORGANIZATION_ADMIN.ANALYTICS]: <AnalyticsView />,
    [DASHBOARD_VIEWS.ORGANIZATION_ADMIN.SETTINGS]: <SettingsView />,
    [DASHBOARD_VIEWS.ORGANIZATION_ADMIN.QUESTIONS]: <QuestionsView />,
    [DASHBOARD_VIEWS.ORGANIZATION_ADMIN.QUESTION_MANAGEMENT]: <QuestionManagementView />,
  }), [MainDashboardView, ProfileView, EventsView, MembersView, SessionsView, AnalyticsView, SettingsView, QuestionsView, QuestionManagementView]);

  console.log('[OrganizationAdminDashboard] Render, currentView:', currentView);

  return (
    <>
      <ViewRouter
        views={views}
        currentView={currentView}
        onViewChange={goToView}
        defaultView={DASHBOARD_VIEWS.ORGANIZATION_ADMIN.DASHBOARD}
      />

      {/* Share Event Dialog */}
      <Dialog open={!!shareEventId} onOpenChange={() => setShareEventId(undefined)}>
        <DialogContent className="max-w-md">
          <DialogTitle>Share Event</DialogTitle>
          {isShareEventLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : shareEventLink ? (
            <div className="space-y-4 py-4">
              <p className="text-sm text-muted-foreground">Copy the event link below to share with others:</p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareEventLink}
                  className="flex-1 px-3 py-2 border rounded-md text-sm bg-gray-50"
                />
                <Button
                  size="sm"
                  onClick={() => {
                    navigator.clipboard.writeText(shareEventLink);
                    toast({
                      title: "Success",
                      description: "Event link copied to clipboard!",
                    });
                  }}
                >
                  Copy
                </Button>
              </div>
            </div>
          ) : (
            <div className="py-4">
              <p className="text-sm text-muted-foreground">Unable to generate event link. Please try again.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
