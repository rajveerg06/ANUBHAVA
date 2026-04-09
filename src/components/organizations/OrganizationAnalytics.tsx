import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, Calendar, Users, Video, CheckCircle, Clock, Award } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

interface OrganizationAnalyticsProps {
  organizationId: string;
}

export function OrganizationAnalytics({ organizationId }: OrganizationAnalyticsProps) {
  const { data: analytics, isLoading } = useQuery({
    queryKey: ['organization-analytics', organizationId],
    queryFn: async () => {
      // Get organization members
      const { data: orgProfiles } = await supabase
        .from('profiles')
        .select('user_id, created_at')
        .eq('organization_id', organizationId);

      const orgUserIds = orgProfiles?.map(p => p.user_id) || [];

      // Get events statistics
      const { data: events } = await supabase
        .from('events')
        .select('event_type, status, start_datetime')
        .eq('organization_id', organizationId);

      // Get session statistics - only if there are organization members
      let sessions: any[] = [];
      if (orgUserIds.length > 0) {
        const { data: privateSessions } = await supabase
          .from('private_sessions')
          .select('status, created_at')
          .or(`seeker_id.in.(${orgUserIds.join(',')}),swami_id.in.(${orgUserIds.join(',')})`);
        
        sessions = (privateSessions || []).map(s => ({ ...s, session_type: '1-1' }));
      }
      
      // Add events to sessions
      const orgEvents = events?.map(e => ({ 
        status: e.status === 'scheduled' || e.status === 'completed' || e.status === 'live' ? e.status : 'pending', 
        session_type: e.event_type,
        created_at: e.start_datetime 
      })) || [];
      
      sessions = [...sessions, ...orgEvents];

      // Calculate event statistics
      const upcomingEvents = events?.filter(e => 
        new Date(e.start_datetime) > new Date() && e.status === 'scheduled'
      ).length || 0;

      const completedEvents = events?.filter(e => 
        e.status === 'completed'
      ).length || 0;

      const eventsByType = events?.reduce((acc, event) => {
        acc[event.event_type] = (acc[event.event_type] || 0) + 1;
        return acc;
      }, {} as Record<string, number>) || {};

      // Calculate session statistics
      const completedSessions = sessions?.filter(s => s.status === 'completed').length || 0;
      const pendingSessions = sessions?.filter(s => s.status === 'pending').length || 0;
      const acceptedSessions = sessions?.filter(s => s.status === 'accepted').length || 0;
      
      const sessionCompletionRate = sessions && sessions.length > 0
        ? (completedSessions / sessions.length) * 100
        : 0;

      const sessionsByType = sessions?.reduce((acc, session) => {
        acc[session.session_type] = (acc[session.session_type] || 0) + 1;
        return acc;
      }, {} as Record<string, number>) || {};

      // Calculate member growth
      const memberGrowth = orgProfiles?.reduce((acc, profile) => {
        const month = new Date(profile.created_at).toLocaleDateString('en-US', { 
          month: 'short', 
          year: 'numeric' 
        });
        acc[month] = (acc[month] || 0) + 1;
        return acc;
      }, {} as Record<string, number>) || {};

      return {
        members: {
          total: orgProfiles?.length || 0,
          growth: memberGrowth
        },
        events: {
          total: events?.length || 0,
          upcoming: upcomingEvents,
          completed: completedEvents,
          byType: eventsByType
        },
        sessions: {
          total: sessions?.length || 0,
          completed: completedSessions,
          pending: pendingSessions,
          accepted: acceptedSessions,
          completionRate: sessionCompletionRate,
          byType: sessionsByType
        }
      };
    },
    enabled: !!organizationId
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (!analytics) {
    return (
      <Card>
        <CardContent className="p-8">
          <p className="text-center text-muted-foreground">No analytics data available</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Members</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics?.members.total || 0}</div>
            <p className="text-xs text-muted-foreground">Active members</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Events</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics?.events.total || 0}</div>
            <p className="text-xs text-muted-foreground">
              {analytics?.events.upcoming || 0} upcoming
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
            <Video className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics?.sessions.total || 0}</div>
            <p className="text-xs text-muted-foreground">
              {analytics?.sessions.completed || 0} completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {analytics?.sessions.completionRate.toFixed(0)}%
            </div>
            <Progress 
              value={analytics?.sessions.completionRate || 0} 
              className="mt-2"
            />
          </CardContent>
        </Card>
      </div>

      {/* Detailed Statistics */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Events by Type */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Events by Type
            </CardTitle>
            <CardDescription>Distribution of event types</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {Object.entries(analytics?.events.byType || {}).map(([type, count]) => (
              <div key={type} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="capitalize">{type}</span>
                  <span className="font-medium">{count}</span>
                </div>
                <Progress 
                  value={(count / (analytics?.events.total || 1)) * 100} 
                  className="h-2"
                />
              </div>
            ))}
            {Object.keys(analytics?.events.byType || {}).length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                No events data available
              </p>
            )}
          </CardContent>
        </Card>

        {/* Sessions by Type */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Video className="h-5 w-5" />
              Sessions by Type
            </CardTitle>
            <CardDescription>Distribution of session types</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {Object.entries(analytics?.sessions.byType || {}).map(([type, count]) => (
              <div key={type} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="capitalize">{type.replace('_', ' ')}</span>
                  <span className="font-medium">{Number(count)}</span>
                </div>
                <Progress 
                  value={(Number(count) / (analytics?.sessions.total || 1)) * 100} 
                  className="h-2"
                />
              </div>
            ))}
            {Object.keys(analytics?.sessions.byType || {}).length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                No sessions data available
              </p>
            )}
          </CardContent>
        </Card>

        {/* Session Status Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Session Status
            </CardTitle>
            <CardDescription>Current session states</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Completed</span>
                <span className="font-medium">{analytics?.sessions.completed || 0}</span>
              </div>
              <Progress 
                value={((analytics?.sessions.completed || 0) / (analytics?.sessions.total || 1)) * 100} 
                className="h-2"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Accepted</span>
                <span className="font-medium">{analytics?.sessions.accepted || 0}</span>
              </div>
              <Progress 
                value={((analytics?.sessions.accepted || 0) / (analytics?.sessions.total || 1)) * 100} 
                className="h-2"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Pending</span>
                <span className="font-medium">{analytics?.sessions.pending || 0}</span>
              </div>
              <Progress 
                value={((analytics?.sessions.pending || 0) / (analytics?.sessions.total || 1)) * 100} 
                className="h-2"
              />
            </div>
          </CardContent>
        </Card>

        {/* Member Growth */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Member Growth
            </CardTitle>
            <CardDescription>New members by month</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {Object.entries(analytics?.members.growth || {})
              .slice(-6)
              .map(([month, count]) => (
                <div key={month} className="flex items-center justify-between text-sm">
                  <span>{month}</span>
                  <div className="flex items-center gap-2">
                    <Progress 
                      value={(count / Math.max(...Object.values(analytics?.members.growth || {}))) * 100} 
                      className="h-2 w-32"
                    />
                    <span className="font-medium w-8 text-right">{count}</span>
                  </div>
                </div>
              ))}
            {Object.keys(analytics?.members.growth || {}).length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                No growth data available
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
