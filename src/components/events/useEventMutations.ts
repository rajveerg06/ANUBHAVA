import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { format, startOfMonth, endOfMonth } from 'date-fns';

export const useEventMutations = (user: any, userRole: string, userOrganization: any, monthStart: Date) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Register for event mutation
  const registerMutation = useMutation({
    mutationFn: async (eventId: string) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('event_registrations')
        .insert({
          event_id: eventId,
          user_id: user.id,
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    onSuccess: (createdRegistration, eventId) => {
      console.log('EventCalendar: registerMutation.onSuccess', { createdRegistration, eventId, userId: user?.id });

      // Update caches
      queryClient.setQueryData(['event-registration', eventId, user?.id], createdRegistration);
      queryClient.setQueryData(['user-registrations', format(monthStart, 'yyyy-MM'), user?.id], (old: any) => {
        const existing: any[] = Array.isArray(old) ? old : [];
        if (existing.some(r => r.event_id === eventId)) return existing;
        return [...existing, { event_id: eventId }];
      });

      const eventsKey = ['events', format(monthStart, 'yyyy-MM'), userRole, user?.id, userOrganization?.organization_id];
      queryClient.setQueryData(eventsKey, (old: any) => {
        if (!Array.isArray(old)) return old;
        return old.map((ev: any) => {
          if (ev.id !== eventId) return ev;
          const current = ev.registrations?.[0]?.count || 0;
          return { ...ev, registrations: [{ count: current + 1 }] };
        });
      });

      queryClient.invalidateQueries({ queryKey: ['events'] });

      toast({
        title: 'Registration Successful',
        description: 'You have been registered for this event',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Registration Failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Unregister from event mutation
  const unregisterMutation = useMutation({
    mutationFn: async (eventId: string) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('event_registrations')
        .delete()
        .eq('event_id', eventId)
        .eq('user_id', user.id);

      if (error) throw error;
      return true;
    },
    onSuccess: (_deletedRow, eventId) => {
      console.log('EventCalendar: unregisterMutation.onSuccess', { deletedRow: _deletedRow, eventId, userId: user?.id });

      queryClient.setQueryData(['event-registration', eventId, user?.id], null);
      queryClient.setQueryData(['user-registrations', format(monthStart, 'yyyy-MM'), user?.id], (old: any) => {
        if (!Array.isArray(old)) return [];
        return old.filter((r: any) => r.event_id !== eventId);
      });

      const eventsKey = ['events', format(monthStart, 'yyyy-MM'), userRole, user?.id, userOrganization?.organization_id];
      queryClient.setQueryData(eventsKey, (old: any) => {
        if (!Array.isArray(old)) return old;
        return old.map((ev: any) => {
          if (ev.id !== eventId) return ev;
          const current = ev.registrations?.[0]?.count || 0;
          return { ...ev, registrations: [{ count: Math.max(0, current - 1) }] };
        });
      });

      queryClient.invalidateQueries({ queryKey: ['events'] });
      toast({
        title: 'Unregistered Successfully',
        description: 'You have been unregistered from this event',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Unregistration Failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Cancel event mutation
  const cancelEventMutation = useMutation({
    mutationFn: async (eventId: string) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { data: event } = await supabase
        .from('events')
        .select('title')
        .eq('id', eventId)
        .single();

      const { error } = await supabase
        .from('events')
        .delete()
        .eq('id', eventId);

      if (error) throw error;

      if (event) {
        await supabase.functions.invoke('notify-event-cancelled', {
          body: {
            eventId,
            eventTitle: event.title,
            cancelledBy: user.id,
          },
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['private-sessions'] });
      toast({
        title: "Success",
        description: "Event deleted successfully. Registered seekers and cohosts have been notified.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Delete Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateSessionTimeMutation = useMutation({
    mutationFn: async ({ sessionId, scheduledAt, durationMinutes }: { sessionId: string; scheduledAt: string; durationMinutes: number }) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('private_sessions')
        .update({
          scheduled_at: scheduledAt,
          duration_minutes: durationMinutes,
          status: 'scheduled',
        })
        .eq('id', sessionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['private-sessions'] });
      toast({
        title: "Session Time Updated",
        description: "Session timing has been saved",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const approveSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('private_sessions')
        .update({ status: 'accepted' })
        .eq('id', sessionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['private-sessions'] });
      toast({
        title: "Session Approved",
        description: "The session request has been approved",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const rejectSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('private_sessions')
        .update({ status: 'rejected' })
        .eq('id', sessionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['private-sessions'] });
      toast({
        title: "Session Rejected",
        description: "The session request has been rejected",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    registerMutation,
    unregisterMutation,
    cancelEventMutation,
    updateSessionTimeMutation,
    approveSessionMutation,
    rejectSessionMutation,
  };
};