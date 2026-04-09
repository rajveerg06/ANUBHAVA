import React, { useState, startTransition, useCallback, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Users, Calendar, Video, TrendingUp, Settings, Shield, Pencil, Trash2, Building2, CheckSquare, Check, X, Eye, Filter, ArrowLeft, Plus, Link } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { EventCalendar } from '@/components/events/EventCalendar';
import { EventForm } from '@/components/events/EventForm';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { UserProfile } from '@/components/profile/UserProfile';
import { FacilitatorPlatformSettings } from '@/components/organizations/FacilitatorPlatformSettings';
import { OrganizationApproval } from '@/components/organizations/OrganizationApproval';
// LiveSessionDetailsView removed - using new session tables
import OrganizationsManagement from '@/components/organizations/OrganizationsManagement';
import { DASHBOARD_VIEWS, FacilitatorView } from '@/lib/constants/dashboardViews';
import { ViewRouter } from '@/components/shared/ViewRouter';
import { DashboardSectionHeader } from '@/components/shared/headers/DashboardSectionHeader';
import { ViewHeader } from '@/components/shared/headers/ViewHeader';
import { StatCard } from '@/components/shared/StatCard';
import { EventListPopoverCard, type EventListItem } from '@/components/shared/EventListPopoverCard';
import { useDashboardView } from '@/hooks/useDashboardView';
import { getRoleDisplayName } from '@/lib/constants/roleDisplayNames';
import { CreateInstantSession } from '@/components/sessions/CreateInstantSession';
import { UsersManagementView } from '@/components/dashboard/UsersManagementView';

export function FacilitatorDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const [orgFilter, setOrgFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [sessionFilters, setSessionFilters] = useState({
    dateFrom: '',
    dateTo: '',
    organizationId: 'all',
    swamiId: 'all',
    status: 'all'
  });
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [rejectingSessionId, setRejectingSessionId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [upcomingEventsOpen, setUpcomingEventsOpen] = useState(false);
  const [ongoingEventsOpen, setOngoingEventsOpen] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreateSwamijiDialogOpen, setIsCreateSwamijiDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<{
    id: string;
    user_id: string;
    full_name: string;
    email: string;
    role: string;
    language_preference?: string;
    organization_id?: string | null;
  } | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [creatingOrg, setCreatingOrg] = useState(false);
  const [editingOrg, setEditingOrg] = useState<string>('all');
  const [deletingOrgId, setDeletingOrgId] = useState<string | null>(null);
  const [shareEventId, setShareEventId] = useState<string | undefined>();
  const [instantSessionDialogOpen, setInstantSessionDialogOpen] = useState(false);
  const { currentView, goToView} = useDashboardView(DASHBOARD_VIEWS.FACILITATOR);

  // Debug: Track shareEventId changes
  useEffect(() => {
    console.log('[FacilitatorDashboard] shareEventId state changed to:', shareEventId);
  }, [shareEventId]);

  // Fetch platform statistics
  const { data: stats } = useQuery({
    queryKey: ['platform-stats'],
    queryFn: async () => {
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

      const [usersRes, eventsRes, orgsRes, ongoingEventsRes, upcomingEventsRes, privateSessionsRes] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('events').select('id', { count: 'exact', head: true }),
        supabase.from('organizations').select('id', { count: 'exact', head: true }),
        // Fetch ongoing events (currently ongoing or starting within 10 minutes)
        supabase.from('events').select('id', { count: 'exact', head: true }).lte('start_datetime', new Date(now.getTime() + 10 * 60 * 1000).toISOString()).gt('end_datetime', now.toISOString()),
        // Fetch upcoming events (all future events, start_datetime > now)
        supabase.from('events').select('id', { count: 'exact', head: true }).gt('start_datetime', now.toISOString()),
        // Fetch private sessions count
        supabase.from('private_sessions').select('id', { count: 'exact', head: true }),
      ]);

      const totalSessions = (eventsRes.count || 0) + (privateSessionsRes.count || 0);

      return {
        totalUsers: usersRes.count || 0,
        totalEvents: eventsRes.count || 0,
        totalOrganizations: orgsRes.count || 0,
        ongoingEvents: ongoingEventsRes.count || 0,
        upcomingEvents: upcomingEventsRes.count || 0,
        totalSessions,
      };
    }
  });

  // Fetch upcoming events details for popover (all future events excluding ongoing)
  const { data: upcomingEventsList = [] } = useQuery({
    queryKey: ['facilitator-upcoming-events'],
    queryFn: async () => {
      const now = new Date();

      const { data: events } = await supabase
        .from('events')
        .select('id, title, start_datetime, end_datetime, event_type, livekit_room_id')
        .gt('start_datetime', now.toISOString())
        .order('start_datetime', { ascending: true })
        .limit(50);
      return events || [];
    },
  });

  // Fetch ongoing events details for popover (starting within 10 minutes)
  const { data: ongoingEventsList = [] } = useQuery({
    queryKey: ['facilitator-ongoing-events'],
    queryFn: async () => {
      const now = new Date();
      const tenMinutesFromNow = new Date(now.getTime() + 10 * 60 * 1000);

      const { data: events } = await supabase
        .from('events')
        .select('id, title, start_datetime, end_datetime, event_type, livekit_room_id')
        .lte('start_datetime', tenMinutesFromNow.toISOString())
        .gt('end_datetime', now.toISOString())
        .order('start_datetime', { ascending: true })
        .limit(50);
      return events || [];
    },
  });

  // Fetch all users with their roles
  const { data: users } = useQuery({
    queryKey: ['all-users'],
    queryFn: async () => {
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (profilesError) throw profilesError;

      // Fetch roles for all users
      const userIds = profiles?.map(p => p.user_id) || [];
      
      let roles: any[] = [];
      if (userIds.length > 0) {
        const { data: rolesData, error: rolesError } = await supabase
          .from('user_roles')
          .select('user_id, role')
          .in('user_id', userIds);
        
        if (rolesError) {
          console.warn('Error fetching roles:', rolesError);
          // Continue without roles data instead of failing
        } else {
          roles = rolesData || [];
        }
      }

      // Combine profiles with their roles
      return profiles?.map(profile => ({
        ...profile,
        role: roles?.find(r => r.user_id === profile.user_id)?.role || 'No role'
      }));
    }
  });

  // Fetch all organizations
  const { data: organizations } = useQuery({
    queryKey: ['all-organizations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('organizations')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data;
    }
  });

  // Fetch all sessions with logs and filters
  const { data: sessionsWithLogs, isLoading: isLoadingSessions } = useQuery({
    queryKey: ['sessions-with-logs', sessionFilters],
    queryFn: async () => {
      console.log('[FacilitatorDashboard] Starting sessions query', { filters: sessionFilters });
      const queryStartTime = Date.now();

      // Fetch private sessions (1-on-1 consultations) - WITHOUT joins
      console.log('[FacilitatorDashboard] Fetching private_sessions...');
      const { data: privateSessions, error: privateError } = await supabase
        .from('private_sessions')
        .select('*')
        .order('created_at', { ascending: false });

      if (privateError) {
        console.error('[FacilitatorDashboard] Error fetching private_sessions:', privateError);
        throw privateError;
      }
      console.log('[FacilitatorDashboard] Fetched private_sessions:', { count: privateSessions?.length || 0 });
      
      // Fetch profiles separately for seeker_id and swami_id
      let profileMap = new Map();
      if (privateSessions && privateSessions.length > 0) {
        const seekerIds = [...new Set(privateSessions.map(s => s.seeker_id).filter(Boolean))];
        const swamiIds = [...new Set(privateSessions.map(s => s.swami_id).filter(Boolean))];
        const allUserIds = [...new Set([...seekerIds, ...swamiIds])];

        console.log('[FacilitatorDashboard] Fetching profiles for user IDs:', { 
          seekerCount: seekerIds.length, 
          swamiCount: swamiIds.length, 
          totalUnique: allUserIds.length 
        });

        if (allUserIds.length > 0) {
          const { data: profiles, error: profilesError } = await supabase
            .from('profiles')
            .select('user_id, full_name, email')
            .in('user_id', allUserIds);

          if (profilesError) {
            console.error('[FacilitatorDashboard] Error fetching profiles:', profilesError);
          } else if (profiles) {
            profileMap = new Map(profiles.map(p => [p.user_id, p]));
            console.log('[FacilitatorDashboard] Profiles fetched:', { 
              requested: allUserIds.length, 
              received: profiles.length,
              missingCount: allUserIds.length - profiles.length
            });
            
            // Log missing profiles as edge case
            const missingIds = allUserIds.filter(id => !profileMap.has(id));
            if (missingIds.length > 0) {
              console.warn('[FacilitatorDashboard] Missing profiles for user IDs:', missingIds);
            }
          }
        }
      } else {
        console.log('[FacilitatorDashboard] No private sessions to fetch profiles for');
      }

      // Fetch events (group sessions/workshops)
      console.log('[FacilitatorDashboard] Fetching events...');
      const { data: events, error: eventsError } = await supabase
        .from('events')
        .select(`
          *,
          organization:organization_id(name),
          creator:created_by(user_id, full_name, email)
        `)
        .order('created_at', { ascending: false });

      if (eventsError) {
        console.error('[FacilitatorDashboard] Error fetching events:', eventsError);
        throw eventsError;
      }
      console.log('[FacilitatorDashboard] Fetched events:', { count: events?.length || 0 });

      // Combine and normalize both types
      console.log('[FacilitatorDashboard] Combining and normalizing session data...');
      const allSessions = [
        ...(privateSessions || []).map(s => {
          const seekerData = profileMap.get(s.seeker_id);
          const swamiData = profileMap.get(s.swami_id);
          
          // Edge case: Log sessions with missing profile data
          if (!seekerData || !swamiData) {
            console.warn('[FacilitatorDashboard] Private session missing profile data:', { 
              sessionId: s.id, 
              seekerId: s.seeker_id, 
              swamiId: s.swami_id,
              hasSeekerData: !!seekerData,
              hasSwamiData: !!swamiData
            });
          }
          
          return {
            ...s,
            session_type: 'private' as const,
            seeker: seekerData,
            swamiji: swamiData,
            participant_name: seekerData?.full_name || 'Unknown',
            swami_name: swamiData?.full_name || 'Unknown',
            preferred_datetime: s.preferred_datetime,
          };
        }),
        ...(events || []).map(e => {
          const creatorData = e.creator as { user_id?: string; full_name?: string; email?: string } | null;
          const orgData = e.organization as { name?: string } | null;
          return {
            ...e,
            session_type: 'event' as const,
            seeker: creatorData,
            swamiji: null,
            organization: orgData,
            participant_name: creatorData?.full_name || 'Unknown',
            organization_name: orgData?.name || 'None',
            preferred_datetime: e.start_datetime,
          };
        })
      ];

      const queryDuration = Date.now() - queryStartTime;
      console.log('[FacilitatorDashboard] Query completed', { 
        totalSessions: allSessions.length,
        privateSessions: privateSessions?.length || 0,
        events: events?.length || 0,
        durationMs: queryDuration
      });

      return allSessions;
    }
  });

  // Fetch ALL sessions (for total count)
  const { data: allSessionsData } = useQuery({
    queryKey: ['all-sessions-count'],
    queryFn: async () => {
      // Count private sessions
      const { count: privateCount, error: privateError } = await supabase
        .from('private_sessions')
        .select('*', { count: 'exact', head: true });

      if (privateError) throw privateError;

      // Count events
      const { count: eventsCount, error: eventsError } = await supabase
        .from('events')
        .select('*', { count: 'exact', head: true });

      if (eventsError) throw eventsError;

      return {
        total: (privateCount || 0) + (eventsCount || 0),
        privateSessions: privateCount || 0,
        events: eventsCount || 0
      };
    }
  });

  // Fetch swamijis for filter dropdown
  const { data: swamijis } = useQuery({
    queryKey: ['swamijis-list'],
    queryFn: async () => {
      // Step 1: Get all swamiji user_ids from user_roles
      const { data: roleData, error: roleError } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'swamiji');
      
      if (roleError) throw roleError;
      if (!roleData || roleData.length === 0) return [];
      
      const swamijiIds = roleData.map(r => r.user_id);
      
      // Step 2: Fetch profiles for these users
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('user_id, full_name, email')
        .in('user_id', swamijiIds);
      
      if (profileError) throw profileError;
      
      return profiles || [];
    }
  });

  // Approve session mutation
  const approveMutation = useMutation({
    mutationFn: async ({ sessionId, table }: { sessionId: string; table: 'private_sessions' | 'events' }) => {
      const statusField = table === 'private_sessions' ? 'status' : 'request_status';
      
      // Fix for TC-E007 & TC-E015: Optimistic locking - only update if still pending
      let data: unknown[] | null = null;
      let error: { message: string } | null = null;
      
      if (table === 'private_sessions') {
        const result = await supabase
          .from('private_sessions')
          .update({ status: 'accepted', accepted_at: new Date().toISOString() })
          .eq('id', sessionId)
          .eq('status', 'pending')
          .select();
        data = result.data;
        error = result.error;
      } else {
        const result = await supabase
          .from('events')
          .update({ request_status: 'approved' })
          .eq('id', sessionId)
          .eq('request_status', 'pending')
          .select();
        data = result.data;
        error = result.error;
      }

      if (error) throw error;
      
      // Check if any rows were updated
      if (!data || data.length === 0) {
        throw new Error('Request already processed or not found');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-sessions'] });
      toast({
        title: "Session Approved",
        description: "The session has been approved successfully",
      });
    },
    onError: (error: unknown) => {
      const message = ((error as { message?: string })?.message) || 'An error occurred';
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    },
  });

  // Reject session mutation
  const rejectMutation = useMutation({
    mutationFn: async ({ sessionId, reason, table }: { sessionId: string; reason: string; table: 'private_sessions' | 'events' }) => {
      const statusField = table === 'private_sessions' ? 'status' : 'request_status';
      let error: { message: string } | null = null;
      
      if (table === 'private_sessions') {
        const result = await supabase
          .from('private_sessions')
          .update({ status: 'rejected', rejected_reason: reason })
          .eq('id', sessionId);
        error = result.error;
      } else {
        const result = await supabase
          .from('events')
          .update({ request_status: 'rejected', rejected_reason: reason })
          .eq('id', sessionId);
        error = result.error;
      }

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-sessions'] });
      toast({
        title: "Session Rejected",
        description: "The session has been rejected.",
      });
    },
    onError: (error: unknown) => {
      const message = ((error as { message?: string })?.message) || 'An error occurred';
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    },
  });

  const handleJoinSession = async (session: Record<string, unknown>) => {
    const livekitRoomId = session.livekit_room_id as string | undefined;
    const status = session.status as string | undefined;
    if (livekitRoomId) {
      navigate(`/session/${livekitRoomId}`);
    } else if (status === 'accepted' || status === 'approved' || status === 'scheduled') {
      try {
        const id = String(session.id);
        const roomId = `session-${id}`;
        const isPrivate = (session.session_type as string) === '1-1';
        
        const { error } = isPrivate 
          ? await supabase.from('private_sessions').update({ livekit_room_id: roomId }).eq('id', id)
          : await supabase.from('events').update({ livekit_room_id: roomId }).eq('id', id);

        if (error) throw error;

        navigate(`/session/${roomId}`);
      } catch (error: unknown) {
        const message = ((error as { message?: string })?.message) || 'Failed to create session room';
        toast({
          title: "Error",
          description: message,
          variant: "destructive",
        });
      }
    }
  };

  const handleViewSessionDetails = (sessionId: string) => {
    // Navigate to the actual session page
    navigate(`/session/${sessionId}`);
  };

  type UserUpdate = {
    id: string | number;
    user_id: string;
    full_name?: string;
    email?: string;
    language_preference?: string;
    organization_id?: string | null;
    role?: string;
  };

  // Update user mutation
  const updateUserMutation = useMutation({
    mutationFn: async (userData: UserUpdate) => {
      console.log('🔄 Starting user update for:', userData.id, 'with data:', userData);
      
      // Step 1: Update profile
      console.log('📝 Updating profile...');
      const { data: profileData, error: profileError, count } = await supabase
        .from('profiles')
        .update({
          full_name: userData.full_name,
          email: userData.email,
          language_preference: userData.language_preference,
          organization_id: userData.organization_id,
        })
        .eq('id', String(userData.id))
        .select();

      if (profileError) {
        console.error('❌ Profile update failed:', profileError);
        throw new Error(`Failed to update profile: ${profileError.message}`);
      }
      
      // Check if the update actually happened (RLS might have blocked it)
      if (!profileData || profileData.length === 0) {
        console.error('❌ Profile update returned no data - likely blocked by RLS');
        throw new Error('Failed to update profile: Permission denied. Please ensure you have facilitator role.');
      }
      console.log('✅ Profile updated successfully:', profileData);

      // Step 2: Update role
      console.log('🎭 Updating role to:', userData.role);
      
      // Delete existing roles for this user
      console.log('🗑️ Deleting existing role...');
      const { error: deleteError } = await supabase
        .from('user_roles')
        .delete()
        .eq('user_id', userData.user_id);

      if (deleteError) {
        console.error('❌ Role deletion failed:', deleteError);
        throw new Error(`Failed to delete existing role: ${deleteError.message}`);
      }
      console.log('✅ Existing role deleted');

      // Insert new role
      console.log('➕ Inserting new role...');
      const { error: insertError } = await supabase
        .from('user_roles')
        .insert({ user_id: userData.user_id, role: userData.role as 'facilitator' | 'organization_admin' | 'seeker' | 'speaker' | 'swamiji' });

      if (insertError) {
        console.error('❌ Role insertion failed:', insertError);
        throw new Error(`Failed to insert new role: ${insertError.message}`);
      }
      console.log('✅ New role inserted successfully');
      console.log('🎉 User update completed successfully');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
      toast({ title: 'User updated successfully' });
      setEditingUser(null);
    },
    onError: (error: unknown) => {
      const message = ((error as { message?: string })?.message) || 'Error updating user';
      toast({ title: 'Error updating user', description: message, variant: 'destructive' });
    }
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const { data: { session } } = await supabase.auth.getSession();
      
      const { data, error } = await supabase.functions.invoke('delete-user', {
        body: { userId },
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
      queryClient.invalidateQueries({ queryKey: ['platform-stats'] });
      toast({ title: 'User deleted successfully' });
      setDeletingUserId(null);
    },
    onError: (error: unknown) => {
      const message = ((error as { message?: string })?.message) || 'Error deleting user';
      toast({ title: 'Error deleting user', description: message, variant: 'destructive' });
    }
  });

  const createOrgMutation = useMutation({
    mutationFn: async (orgData: Record<string, unknown>) => {
      const { error } = await supabase
        .from('organizations')
        .insert({
          name: orgData.name as string,
          description: orgData.description as string | undefined,
          location: orgData.location as string | undefined,
          contact_email: orgData.contact_email as string | undefined,
          contact_phone: orgData.contact_phone as string | undefined,
          website: orgData.website as string | undefined,
          founded_year: orgData.founded_year as number | undefined,
          status: (orgData.status as string) || 'pending',
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-organizations'] });
      queryClient.invalidateQueries({ queryKey: ['platform-stats'] });
      toast({ title: 'Organization created successfully' });
      setCreatingOrg(false);
    },
    onError: (error: unknown) => {
      const message = ((error as { message?: string })?.message) || 'Error creating organization';
      toast({ title: 'Error creating organization', description: message, variant: 'destructive' });
    }
  });

  const updateOrgMutation = useMutation({
    mutationFn: async (orgData: Record<string, unknown>) => {
      const { error } = await supabase
        .from('organizations')
        .update({
          name: orgData.name as string,
          description: orgData.description as string | undefined,
          location: orgData.location as string | undefined,
          contact_email: orgData.contact_email as string | undefined,
          contact_phone: orgData.contact_phone as string | undefined,
          website: orgData.website as string | undefined,
          founded_year: orgData.founded_year as number | undefined,
          status: orgData.status as string | undefined,
        })
        .eq('id', orgData.id as string);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-organizations'] });
      toast({ title: 'Organization updated successfully' });
      setEditingOrg('all');
    },
    onError: (error: unknown) => {
      const message = ((error as { message?: string })?.message) || 'Error updating organization';
      toast({ title: 'Error updating organization', description: message, variant: 'destructive' });
    }
  });

  // Delete organization mutation
  const deleteOrgMutation = useMutation({
    mutationFn: async (orgId: string) => {
      const { error } = await supabase
        .from('organizations')
        .delete()
        .eq('id', orgId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-organizations'] });
      queryClient.invalidateQueries({ queryKey: ['platform-stats'] });
      toast({ title: 'Organization deleted successfully' });
      setDeletingOrgId(null);
    },
    onError: (error: unknown) => {
      const message = ((error as { message?: string })?.message) || 'Error deleting organization';
      toast({ title: 'Error deleting organization', description: message, variant: 'destructive' });
    }
  });

  // Create User mutation (Unified for all roles)
  const createSwamijiMutation = useMutation({
    mutationFn: async (userData: { email: string; full_name: string; mobile_number: string; role: 'facilitator' | 'organization_admin' | 'swamiji' | 'speaker' | 'seeker'; organization_id: string | null }) => {
      console.log('Creating user account for:', userData.email, 'with role:', userData.role);

      // Create the user account
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: userData.email,
        password: 'Anubhava123!', // Default easy password for all users
        options: {
          data: {
            full_name: userData.full_name,
            organization_id: userData.organization_id,
            role: userData.role // Pass the role in metadata so the trigger creates the correct role
          },
          emailRedirectTo: 'https://anubhava.app/auth'
        }
      });

      if (authError) {
        console.error('Auth signup error:', authError);
        throw authError;
      }

      if (!authData.user) {
        throw new Error('User creation failed - no user returned');
      }

      console.log('User created successfully:', authData.user.id);

      // Create profile
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          user_id: authData.user.id,
          full_name: userData.full_name,
          email: userData.email,
          mobile_number: userData.mobile_number,
          organization_id: userData.organization_id
        });

      if (profileError) {
        console.error('Profile creation error:', profileError);
        throw profileError;
      }

      console.log('Profile created successfully');

      // Assign role (in case the trigger didn't create it)
      const { error: roleError } = await supabase
        .from('user_roles')
        .upsert([{
          user_id: authData.user.id,
          role: userData.role
        }], {
          onConflict: 'user_id,role'
        });

      if (roleError) {
        console.error('Role assignment error:', roleError);
        // Don't throw here as the role might already exist from the trigger
        console.log('Role might already exist, continuing...');
      } else {
        console.log('Role assigned successfully:', userData.role);
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
      queryClient.invalidateQueries({ queryKey: ['platform-stats'] });
      toast({
        title: `${getRoleDisplayName(variables.role)} Created`,
        description: `${variables.full_name} account created successfully. They will receive an email to set their password.`,
      });
      setIsCreateSwamijiDialogOpen(false);
    },
    onError: (error: unknown) => {
      console.error('User creation failed:', error);
      const message = ((error as { message?: string })?.message) || 'Error creating user';
      toast({
        title: "Error Creating User",
        description: message,
        variant: "destructive",
      });
    }
  });



  type SessionRow = {
    id: string;
    title?: string;
    seeker?: { user_id?: string; full_name?: string; email?: string } | null;
    swamiji?: { user_id?: string; full_name?: string; email?: string } | null;
    organization?: { name?: string } | null;
    scheduled_at?: string;
    status?: string;
    request_status?: string;
    session_type?: 'private' | 'event';
    preferred_datetime?: string;
    start_datetime?: string;
  };

  const SessionsView = () => (
    <div className="space-y-6">
      <ViewHeader title="Session Monitoring" onBack={() => goToView(DASHBOARD_VIEWS.FACILITATOR.DASHBOARD)} backPosition="right" backButtonLabel="Back to Dashboard" />

      {/* Filters Card */}
      <Card className="py-2">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Filter className="h-4 w-4" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0 px-6">
          <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Date From */}
            <div className="space-y-1">
              <Label htmlFor="dateFrom" className="text-xs">From Date</Label>
              <Input
                id="dateFrom"
                type="date"
                value={sessionFilters.dateFrom}
                onChange={(e) => setSessionFilters(prev => ({ ...prev, dateFrom: e.target.value }))}
                className="h-8 text-sm"
              />
            </div>

            {/* Date To */}
            <div className="space-y-1">
              <Label htmlFor="dateTo" className="text-xs">To Date</Label>
              <Input
                id="dateTo"
                type="date"
                value={sessionFilters.dateTo}
                onChange={(e) => setSessionFilters(prev => ({ ...prev, dateTo: e.target.value }))}
                className="h-8 text-sm"
              />
            </div>

            {/* Organization Filter */}
            <div className="space-y-1">
              <Label htmlFor="organization" className="text-xs">Organization</Label>
              <Select
                value={sessionFilters.organizationId}
                onValueChange={(value) => setSessionFilters(prev => ({ ...prev, organizationId: value }))}
              >
                <SelectTrigger id="organization" className="h-8 text-sm">
                  <SelectValue placeholder="All Organizations" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Organizations</SelectItem>
                  {organizations?.map((org) => (
                    <SelectItem key={String(org.id)} value={String(org.id)}>{String(org.name)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Swamiji Filter */}
            <div className="space-y-1">
              <Label htmlFor="swamiji" className="text-xs">Swamiji</Label>
              <Select
                value={sessionFilters.swamiId}
                onValueChange={(value) => setSessionFilters(prev => ({ ...prev, swamiId: value }))}
              >
                <SelectTrigger id="swamiji" className="h-8 text-sm">
                  <SelectValue placeholder="All Swamijis" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Swamijis</SelectItem>
                  {swamijis?.map((swami) => (
                    <SelectItem key={swami.user_id} value={swami.user_id}>
                      {swami.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Status Filter */}
            <div className="space-y-1">
              <Label htmlFor="status" className="text-xs">Status</Label>
              <Select
                value={sessionFilters.status}
                onValueChange={(value) => setSessionFilters(prev => ({ ...prev, status: value }))}
              >
                <SelectTrigger id="status" className="h-8 text-sm">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="accepted">Accepted</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="scheduled">Scheduled</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Reset Filters Button */}
          <div className="flex justify-end mt-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => setSessionFilters({
                dateFrom: '',
                dateTo: '',
                organizationId: 'all',
                swamiId: 'all',
                status: 'all'
              })}
            >
              Reset Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Sessions Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Sessions</CardTitle>
          <CardDescription>
            {isLoadingSessions ? 'Loading...' : `${sessionsWithLogs?.length || 0} session(s) found`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingSessions ? (
            <div className="text-center py-8">Loading sessions...</div>
          ) : !sessionsWithLogs || sessionsWithLogs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No sessions found. Try adjusting your filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Seeker</TableHead>
                    <TableHead>Swamiji</TableHead>
                    <TableHead>Organization</TableHead>
                    <TableHead>Scheduled</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sessionsWithLogs.map((session: SessionRow) => (
                    <TableRow key={session.id}>
                      {/* Title - Clickable */}
                      <TableCell className="font-medium">
                        <Button
                          variant="link"
                          className="p-0 h-auto font-medium text-left"
                          onClick={() => handleViewSessionDetails(session.id)}
                        >
                          {session.title || 'Untitled Session'}
                        </Button>
                      </TableCell>

                      {/* Seeker */}
                      <TableCell>
                        <div>
                          <div className="font-medium">{session.seeker?.full_name || 'N/A'}</div>
                          <div className="text-xs text-muted-foreground">{session.seeker?.email}</div>
                        </div>
                      </TableCell>

                      {/* Swamiji */}
                      <TableCell>
                        <div>
                          <div className="font-medium">{session.swamiji?.full_name || 'N/A'}</div>
                          <div className="text-xs text-muted-foreground">{session.swamiji?.email}</div>
                        </div>
                      </TableCell>

                      {/* Organization */}
                      <TableCell>
                        {session.organization?.name || 'N/A'}
                      </TableCell>

                      {/* Scheduled Time */}
                      <TableCell className="text-sm">
                        {session.scheduled_at 
                          ? new Date(session.scheduled_at).toLocaleString() 
                          : session.preferred_datetime
                          ? new Date(session.preferred_datetime).toLocaleString()
                          : 'Not scheduled'}
                      </TableCell>

                      {/* Status Badge */}
                      <TableCell>
                        <Badge variant={
                          session.status === 'completed' ? 'default' :
                          session.status === 'active' ? 'secondary' :
                          session.status === 'accepted' ? 'outline' :
                          session.status === 'rejected' || session.status === 'cancelled' ? 'destructive' : 
                          'secondary'
                        }>
                          {session.status}
                        </Badge>
                      </TableCell>

                      {/* Actions */}
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {/* Approve - pending only */}
                          {session.status === 'pending' && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => approveMutation.mutate({ 
                                      sessionId: session.id,
                                      table: session.session_type === 'private' ? 'private_sessions' : 'events'
                                    })}
                                    disabled={approveMutation.isPending}
                                  >
                                    <Check className="h-4 w-4 text-primary" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>Approve</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}

                          {/* Reject - pending only */}
                          {session.status === 'pending' && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => setRejectingSessionId(session.id)}
                                  >
                                    <X className="h-4 w-4 text-destructive" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>Reject</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}

                          {/* Join - accepted/scheduled/active */}
                          {(session.status === 'accepted' || session.status === 'scheduled' || session.status === 'active') && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => handleJoinSession(session)}
                                  >
                                    <Video className="h-4 w-4 text-primary" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>Join</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}

                          {/* View Details - always available */}
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => handleViewSessionDetails(session.id)}
                                >
                                  <Eye className="h-4 w-4 text-muted-foreground" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>View Details</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rejection Reason Dialog */}
      <Dialog open={rejectingSessionId !== null} onOpenChange={(open) => {
        if (!open) {
          setRejectingSessionId(null);
          setRejectionReason('');
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Session Request</DialogTitle>
            <DialogDescription>
              Please provide a reason for rejecting this session request.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="rejection-reason">Rejection Reason</Label>
              <Textarea
                id="rejection-reason"
                placeholder="Enter the reason for rejection..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setRejectingSessionId(null);
                setRejectionReason('');
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (rejectingSessionId && rejectionReason.trim()) {
                  // Find session - combine private_sessions and events data
                  const allSessions: Array<Record<string, unknown>> = [];
                  const session = allSessions.find(s => (s.id as string) === rejectingSessionId);
                  const table = (session?.session_type as string) === '1-1' ? 'private_sessions' : 'events';
                  rejectMutation.mutate({ 
                    sessionId: rejectingSessionId, 
                    reason: rejectionReason,
                    table
                  });
                } else {
                  toast({
                    title: "Validation Error",
                    description: "Please provide a rejection reason",
                    variant: "destructive",
                  });
                }
              }}
              disabled={!rejectionReason.trim() || rejectMutation.isPending}
            >
              {rejectMutation.isPending ? "Rejecting..." : "Reject Session"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );

  const OrganizationsView = () => (
    <div className="space-y-6">
      <OrganizationsManagement 
        onBack={() => goToView(DASHBOARD_VIEWS.FACILITATOR.DASHBOARD)}
        userRole="facilitator" 
      />
    </div>
  );

  const EventsView = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Platform Events</h2>
        <div className="flex items-center gap-2">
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
                  onSuccess={(createdEventId) => {
                    console.log('[FacilitatorDashboard] EventForm onSuccess called with:', createdEventId);
                    setIsCreateDialogOpen(false);
                    if (createdEventId) {
                      console.log('[FacilitatorDashboard] Setting shareEventId to:', createdEventId);
                      setShareEventId(createdEventId);
                    } else {
                      console.warn('[FacilitatorDashboard] No createdEventId received');
                    }
                    startTransition(() => {
                      void queryClient.invalidateQueries({ queryKey: ['events'] });
                      void queryClient.invalidateQueries({ queryKey: ['facilitator-upcoming-events'] });
                      void queryClient.invalidateQueries({ queryKey: ['platform-stats'] });
                    });
                  }}
                />
              </div>
            </DialogContent>
          </Dialog>
          <Button variant="outline" onClick={() => goToView(DASHBOARD_VIEWS.FACILITATOR.DASHBOARD)}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>
      <EventCalendar />
    </div>
  );

  // Create User Form Component (Unified for all roles)
  const CreateUserForm = () => {
    const [formData, setFormData] = useState({
      email: '',
      full_name: '',
      mobile_number: '',
      role: 'seeker',
      organization_id: ''
    });

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();

      // Validation for roles that require organization
      if ((formData.role === 'swamiji' || formData.role === 'speaker' || formData.role === 'organization_admin') && !formData.organization_id) {
        toast({
          title: "Validation Error",
          description: "Please select an organization for this role",
          variant: "destructive",
        });
        return;
      }

      createSwamijiMutation.mutate({
        email: formData.email,
        full_name: formData.full_name,
        mobile_number: formData.mobile_number,
        role: formData.role as 'facilitator' | 'organization_admin' | 'swamiji' | 'speaker' | 'seeker',
        organization_id: formData.organization_id || null
      });

      // Reset form
      setFormData({
        email: '',
        full_name: '',
        mobile_number: '',
        role: 'seeker',
        organization_id: ''
      });
    };

    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="role">Role</Label>
          <Select
            value={formData.role}
            onValueChange={(value) => setFormData(prev => ({ ...prev, role: value }))}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="seeker">Seeker</SelectItem>
              <SelectItem value="swamiji">Swamiji</SelectItem>
              <SelectItem value="speaker">Speaker</SelectItem>
              <SelectItem value="organization_admin">Organization Admin</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="full_name">Full Name</Label>
          <Input
            id="full_name"
            value={formData.full_name}
            onChange={(e) => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
            placeholder="Enter full name"
            required
          />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
            placeholder="Enter email address"
            required
          />
        </div>
        <div>
          <Label htmlFor="mobile_number">Mobile Number</Label>
          <Input
            id="mobile_number"
            value={formData.mobile_number}
            onChange={(e) => setFormData(prev => ({ ...prev, mobile_number: e.target.value }))}
            placeholder="Enter mobile number"
          />
        </div>
        {(formData.role === 'swamiji' || formData.role === 'speaker' || formData.role === 'organization_admin') && (
          <div>
            <Label htmlFor="organization">Organization</Label>
            <Select
              value={formData.organization_id}
              onValueChange={(value) => setFormData(prev => ({ ...prev, organization_id: value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select organization" />
              </SelectTrigger>
              <SelectContent>
                {organizations?.map((org) => (
                  <SelectItem key={String(org.id)} value={String(org.id)}>
                    {String(org.name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="flex justify-end gap-2 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsCreateSwamijiDialogOpen(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={createSwamijiMutation.isPending}>
            {createSwamijiMutation.isPending ? 'Creating...' : `Create ${getRoleDisplayName(formData.role)}`}
          </Button>
        </div>
      </form>
    );
  };

  const UsersViewComponent = () => (
    <UsersManagementView
      users={users || []}
      organizations={organizations || []}
      onBack={() => goToView(DASHBOARD_VIEWS.FACILITATOR.DASHBOARD)}
      editingUser={editingUser}
      setEditingUser={setEditingUser}
      deletingUserId={deletingUserId}
      setDeletingUserId={setDeletingUserId}
      onSaveUser={(user) => updateUserMutation.mutate(user)}
      onDeleteUser={(id) => deleteUserMutation.mutate(id)}
      isSavingUser={updateUserMutation.isPending}
      isDeletingUser={deleteUserMutation.isPending}
      onCreateUser={() => setIsCreateSwamijiDialogOpen(true)}
    />
  );

  const SettingsView = () => (
    <div className="space-y-6">
      <ViewHeader title="Platform Settings" onBack={() => goToView(DASHBOARD_VIEWS.FACILITATOR.DASHBOARD)} backPosition="right" backButtonLabel="Back to Dashboard" />
      <FacilitatorPlatformSettings />
    </div>
  );

  const AnalyticsView = () => (
    <div className="space-y-6">
      <ViewHeader title="Platform Analytics" onBack={() => goToView(DASHBOARD_VIEWS.FACILITATOR.DASHBOARD)} backPosition="right" backButtonLabel="Back to Dashboard" />

      {/* Key Metrics */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalUsers || 0}</div>
            <p className="text-xs text-muted-foreground">Registered users</p>
          </CardContent>
        </Card>

        <Popover open={upcomingEventsOpen} onOpenChange={setUpcomingEventsOpen}>
          <PopoverTrigger asChild>
            <Card className="cursor-pointer hover:shadow-md transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Upcoming Events</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold hover:underline cursor-pointer">{stats?.upcomingEvents || 0}</div>
                <p className="text-xs text-muted-foreground">Future spiritual events</p>
              </CardContent>
            </Card>
          </PopoverTrigger>
          <PopoverContent side="bottom" align="center" className="w-80">
            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
              <h4 className="font-semibold text-sm">Upcoming Events</h4>
              {upcomingEventsList && upcomingEventsList.length > 0 ? (
                <div className="space-y-2">
                  {upcomingEventsList.map((event: Record<string, unknown>) => (
                    <div key={(event.id as string) || Math.random().toString()} className="flex items-center justify-between p-2 rounded text-xs bg-muted/50 border">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{(event.title as string) || (event.name as string)}</p>
                        <p className="text-muted-foreground">
                          {new Date((event.start_datetime as string) || '').toLocaleDateString([], { month: 'short', day: 'numeric' })} • 
                          {new Date((event.start_datetime as string) || '').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground py-2">No upcoming events</p>
              )}
            </div>
          </PopoverContent>
        </Popover>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Organizations</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalOrganizations || 0}</div>
            <p className="text-xs text-muted-foreground">Active organizations</p>
          </CardContent>
        </Card>
      </div>

      {/* Activity Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Platform Activity</CardTitle>
          <CardDescription>Overview of user engagement and platform usage</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium">Active Users</span>
              </div>
              <span className="text-2xl font-bold">{stats?.totalUsers || 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Video className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium">Session Requests</span>
              </div>
              <span className="text-2xl font-bold">{stats?.totalSessions || 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium">Upcoming Events</span>
              </div>
              <span className="text-2xl font-bold">{stats?.totalEvents || 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium">Organizations</span>
              </div>
              <span className="text-2xl font-bold">{stats?.totalOrganizations || 0}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* User Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>User Distribution by Role</CardTitle>
          <CardDescription>Breakdown of users across different roles</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm">Seekers</span>
              <Badge variant="secondary">{users?.filter(u => u.role === 'seeker').length || 0}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Swamijis</span>
              <Badge variant="secondary">{users?.filter(u => u.role === 'swamiji').length || 0}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Organization Admins</span>
              <Badge variant="secondary">{users?.filter(u => u.role === 'organization_admin').length || 0}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Super Admins</span>
              <Badge variant="secondary">{users?.filter(u => u.role === 'facilitator').length || 0}</Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const MainDashboardView = useCallback(() => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <DashboardSectionHeader
          icon={<Shield className="h-5 w-5 text-primary" />}
          title="Super Admin Dashboard"
          description="Platform Administration & Overview"
        />
        <div className="flex items-center gap-2">
          <Button size="sm" className="gap-2" onClick={() => setInstantSessionDialogOpen(true)}>
            <Link className="h-4 w-4" />
            Create Event
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate('/sessions')}>
            Manage Sessions
          </Button>
        </div>
      </div>

      {/* Statistics Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Users"
          icon={<Users className="h-4 w-4 text-muted-foreground" />}
          count={stats?.totalUsers || 0}
          subtitle="Registered on platform"
          onClick={() => goToView(DASHBOARD_VIEWS.FACILITATOR.USERS)}
        />

        <EventListPopoverCard
          title="Ongoing Events"
          icon={<Video className="h-4 w-4 text-muted-foreground" />}
          count={stats?.ongoingEvents || 0}
          subtitle="Currently happening"
          popoverTitle="Ongoing Events"
          emptyMessage="No ongoing events"
          events={ongoingEventsList as EventListItem[]}
          popoverAlign="center"
          open={ongoingEventsOpen}
          onOpenChange={setOngoingEventsOpen}
          renderAction={(event, close) => (event.livekit_room_id as string) ? (
            <Button size="sm" variant="default" className="ml-2" onClick={() => { navigate(`/session/${event.livekit_room_id as string}`); close(); }}>
              Join
            </Button>
          ) : null}
        />

        <StatCard
          title="Total Events"
          icon={<Calendar className="h-4 w-4 text-muted-foreground" />}
          count={stats?.totalEvents || 0}
          subtitle="Scheduled events"
          onClick={() => goToView(DASHBOARD_VIEWS.FACILITATOR.EVENTS)}
        />

        <StatCard
          title="Organizations"
          icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
          count={stats?.totalOrganizations || 0}
          subtitle="Registered organizations"
          onClick={() => goToView(DASHBOARD_VIEWS.FACILITATOR.ORGANIZATIONS)}
        />

        <EventListPopoverCard
          title="Upcoming Events"
          icon={<Calendar className="h-4 w-4 text-primary" />}
          count={stats?.upcomingEvents || 0}
          subtitle="Future spiritual events"
          popoverTitle="Upcoming Events"
          emptyMessage="No upcoming events"
          events={upcomingEventsList as EventListItem[]}
          popoverAlign="end"
          open={upcomingEventsOpen}
          onOpenChange={setUpcomingEventsOpen}
          renderAction={(event, close) => (event.livekit_room_id as string) ? (
            <Button size="sm" variant="default" className="ml-2" onClick={() => { navigate(`/session/${event.livekit_room_id as string}`); close(); }}>
              View
            </Button>
          ) : null}
        />
      </div>

      {/* Management Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">

        <Card className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer" onClick={() => goToView(DASHBOARD_VIEWS.FACILITATOR.EVENTS)}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              Event Management
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              View and manage all platform events
            </p>
            <Button variant="sacred" className="w-full">
              Manage Events
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer" onClick={() => goToView(DASHBOARD_VIEWS.FACILITATOR.USERS)}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              User Management
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Manage users, roles, and permissions
            </p>
            <Button variant="sacred" className="w-full">
              Manage Users
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer" onClick={() => goToView(DASHBOARD_VIEWS.FACILITATOR.ORGANIZATIONS)}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              Organizations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Manage spiritual organization registrations
            </p>
            <Button variant="sacred" className="w-full">
              Manage Organizations
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer" onClick={() => goToView(DASHBOARD_VIEWS.FACILITATOR.ANALYTICS)}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Analytics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              View platform statistics and insights
            </p>
            <Button variant="sacred" className="w-full">
              View Analytics
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer" onClick={() => goToView(DASHBOARD_VIEWS.FACILITATOR.SESSIONS)}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Video className="h-5 w-5 text-primary" />
              Session Monitoring
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Monitor sessions and track errors
            </p>
            <Button variant="sacred" className="w-full">
              View Sessions
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-gentle hover:shadow-sacred transition-sacred cursor-pointer" onClick={() => goToView(DASHBOARD_VIEWS.FACILITATOR.SETTINGS)}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-primary" />
              Platform Settings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4 line-clamp-2 min-h-10">
              Configure platform-wide settings
            </p>
            <Button variant="sacred" className="w-full">
              Settings
            </Button>
          </CardContent>
        </Card>

      </div>
    </div>
  ), [navigate, goToView, stats]);

  // Define views object for ViewRouter
  const views = {
    [DASHBOARD_VIEWS.FACILITATOR.DASHBOARD]: <MainDashboardView />,
    [DASHBOARD_VIEWS.FACILITATOR.SESSIONS]: <SessionsView />,
    [DASHBOARD_VIEWS.FACILITATOR.ORGANIZATIONS]: <OrganizationsView />,
    [DASHBOARD_VIEWS.FACILITATOR.EVENTS]: <EventsView />,
    [DASHBOARD_VIEWS.FACILITATOR.USERS]: <UsersViewComponent />,
    [DASHBOARD_VIEWS.FACILITATOR.SETTINGS]: <SettingsView />,
    [DASHBOARD_VIEWS.FACILITATOR.ANALYTICS]: <AnalyticsView />,
  };

  return (
    <>
      <ViewRouter
        views={views}
        currentView={currentView}
        onViewChange={goToView}
        defaultView={DASHBOARD_VIEWS.FACILITATOR.DASHBOARD}
      />

      {/* Share Event Dialog */}
      <ShareEventDialog 
        shareEventId={shareEventId} 
        onClose={() => setShareEventId(undefined)} 
      />

      {/* Create Instant Session Dialog */}
      <CreateInstantSession 
        dialogOpen={instantSessionDialogOpen}
        onClose={() => setInstantSessionDialogOpen(false)}
        onSessionCreated={(sessionId, link) => {
          setInstantSessionDialogOpen(false);
          setShareEventId(sessionId);
        }}
      />
    </>
  );
};

// ShareEventDialog Component
function ShareEventDialog({ shareEventId, onClose }: { shareEventId?: string; onClose: () => void }) {
  const { toast } = useToast();
  
  console.log('[ShareEventDialog] Rendered with shareEventId:', shareEventId);
  
  // Fetch event details to get the livekit_room_id
  const { data: eventDetails, isLoading } = useQuery({
    queryKey: ['event-details', shareEventId],
    queryFn: async () => {
      if (!shareEventId) return null;
      
      console.log('[ShareEventDialog] Fetching event details for:', shareEventId);
      
      const { data, error } = await supabase
        .from('events')
        .select('id, title, livekit_room_id')
        .eq('id', shareEventId)
        .single();
      
      if (error) {
        console.error('[ShareEventDialog] Error fetching event:', error);
        return null;
      }
      
      console.log('[ShareEventDialog] Event details fetched:', data);
      return data;
    },
    enabled: !!shareEventId,
  });

  const eventLink = eventDetails?.livekit_room_id 
    ? `${window.location.origin}/join/${eventDetails.livekit_room_id}`
    : '';

  const handleCopyLink = () => {
    if (eventLink) {
      navigator.clipboard.writeText(eventLink);
      toast({
        title: "Success",
        description: "Event link copied to clipboard! Share this with participants.",
      });
    }
  };

  return (
    <Dialog open={!!shareEventId} onOpenChange={(open) => {
      console.log('[ShareEventDialog] Dialog onOpenChange called with:', open);
      if (!open) onClose();
    }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share Event</DialogTitle>
          <DialogDescription>
            {eventDetails?.title ? `Share "${eventDetails.title}" with participants` : 'Share this event with participants'}
          </DialogDescription>
        </DialogHeader>
        
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : eventLink ? (
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              Copy the event link below. Recipients will be guided to login/signup and then join the event.
            </p>
            <div className="flex items-center gap-2">
              <Input
                type="text"
                readOnly
                value={eventLink}
                className="flex-1 font-mono text-sm"
              />
              <Button size="sm" onClick={handleCopyLink}>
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
  );
}

