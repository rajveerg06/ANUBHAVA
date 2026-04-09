import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/auth/AuthContext';

export const useDashboardStats = () => {
  const { user } = useAuth();

  // Fetch today's activity stats
  const todayStats = useQuery({
    queryKey: ['devotee-today-stats', user?.id],
    queryFn: async () => {
      if (!user) return null;

      const today = new Date().toISOString().split('T')[0];

      return {
        activeSessions: 0,
        activeParticipants: 0,
        questionsAnswered: 0,
      };
    },
    enabled: !!user,
    refetchInterval: 30000,
  });

  // Fetch recent session
  const recentSession = useQuery({
    queryKey: ['recent-session', user?.id],
    queryFn: async () => {
      if (!user) return null;
      return null;
    },
    enabled: !!user,
  });

  // Fetch next event
  const nextEvent = useQuery({
    queryKey: ['next-event'],
    queryFn: async () => {
      const { data } = await supabase
        .from('events')
        .select('title, start_datetime, id')
        .gte('start_datetime', new Date().toISOString())
        .order('start_datetime', { ascending: true })
        .limit(1)
        .maybeSingle();
      return data;
    },
  });

  // Fetch my questions summary
  const myQuestions = useQuery({
    queryKey: ['my-questions-summary', user?.id],
    queryFn: async () => {
      if (!user) return null;

      const [pending, answered] = await Promise.all([
        supabase
          .from('questions')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .eq('status', 'pending'),
        supabase
          .from('questions')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .eq('status', 'answered'),
      ]);

      return {
        pending: pending.count || 0,
        answered: answered.count || 0,
      };
    },
    enabled: !!user,
  });

  return {
    todayStats,
    recentSession,
    nextEvent,
    myQuestions,
  };
};

export const useEventMutations = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['registered-events-count'] });
      queryClient.invalidateQueries({ queryKey: ['registered-events-details'] });
      queryClient.invalidateQueries({ queryKey: ['active-events'] });
      queryClient.invalidateQueries({ queryKey: ['ongoing-events-details'] });
      queryClient.invalidateQueries({ queryKey: ['upcoming-events-details'] });
      toast({
        title: 'Registration Successful',
        description: 'You have been registered for this event',
      });
    },
    onError: (error: Error) => {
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

      // Check if event requires registration
      const { data: event } = await supabase
        .from('events')
        .select('registration_required')
        .eq('id', eventId)
        .eq('registration_required', true)
        .single();

      if (!event) throw new Error('Cannot unregister from events that do require registration');

      const { error } = await supabase
        .from('event_registrations')
        .delete()
        .eq('event_id', eventId)
        .eq('user_id', user.id);

      if (error) throw error;
      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['registered-events-count'] });
      queryClient.invalidateQueries({ queryKey: ['registered-events-details'] });
      queryClient.invalidateQueries({ queryKey: ['active-events'] });
      queryClient.invalidateQueries({ queryKey: ['ongoing-events-details'] });
      queryClient.invalidateQueries({ queryKey: ['upcoming-events-details'] });
      toast({
        title: 'Unregistered Successfully',
        description: 'You have been unregistered from this event',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Unregistration Failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  return {
    registerMutation,
    unregisterMutation,
  };
};