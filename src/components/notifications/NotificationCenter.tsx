import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Bell, CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';

interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  metadata: any;
  read: boolean;
  created_at: string;
}

interface OngoingEvent {
  id: string;
  title: string;
  start_datetime: string;
  livekit_room_id: string;
}

interface NotificationCenterProps {
  onNavigate?: (view: string, data?: any) => void;
}

// Global registry for notification subscriptions (using localStorage for persistence)
const getGlobalSubscriptions = () => {
  try {
    const stored = localStorage.getItem('global_subscriptions');
    return stored ? new Map(JSON.parse(stored)) : new Map();
  } catch {
    return new Map();
  }
};

const setGlobalSubscriptions = (subscriptions: Map<string, any>) => {
  try {
    localStorage.setItem('global_subscriptions', JSON.stringify(Array.from(subscriptions.entries())));
  } catch (e) {
    console.warn('Failed to persist global subscriptions:', e);
  }
};

let globalSubscriptions = getGlobalSubscriptions();

export function NotificationCenter({ onNavigate }: NotificationCenterProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  // Fetch notifications
  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications', showArchived],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      let query = supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id);

      if (showArchived) {
        query = query.eq('archived', true);
      } else {
        query = query.or('archived.eq.false,archived.is.null');
      }

      const { data, error } = await query
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      return data as Notification[];
    },
  });

  // Fetch ongoing events (within 10 minutes)
  const { data: ongoingEvents = [] } = useQuery({
    queryKey: ['ongoingEvents'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const now = new Date();
      const tenMinutesAgo = new Date(now.getTime() - 10 * 60000);
      const tenMinutesFromNow = new Date(now.getTime() + 10 * 60000);

      const { data, error } = await supabase
        .from('events')
        .select('id, title, start_datetime, livekit_room_id')
        .eq('status', 'active')
        .gte('start_datetime', tenMinutesAgo.toISOString())
        .lte('start_datetime', tenMinutesFromNow.toISOString())
        .order('start_datetime', { ascending: true });

      if (error) throw error;
      return data as OngoingEvent[];
    },
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  // Count unread notifications
  const unreadCount = notifications.filter(n => !n.read).length;

  // Real-time subscription
  useEffect(() => {
    const subscriptionKey = 'notification_subscription_active';

    // Check if we already have this subscription active globally
    if (localStorage.getItem(subscriptionKey)) {
      return;
    }

    let channel: any;

    const setupChannel = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      channel = supabase
        .channel('notifications-changes')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            console.log('New notification:', payload);
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
            
            // Show toast for new notification
            const notification = payload.new as Notification;
            
            // Check if we've already shown a toast for this notification
            const toastKey = `toast_shown_${notification.id}`;
            if (localStorage.getItem(toastKey)) {
              console.log('Toast already shown for notification:', notification.id);
              return;
            }
            
            console.log('Showing toast for notification:', notification.title, notification.message);
            toast({
              title: notification.title,
              description: notification.message,
            });
            
            // Mark this notification as having been toasted
            localStorage.setItem(toastKey, 'true');
          }
        )
        .subscribe();

      // Mark as active globally
      localStorage.setItem(subscriptionKey, 'true');

      console.log('NotificationCenter: Subscription created and marked active globally');
    };

    setupChannel();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
        // Keep the flag active to prevent other instances from creating subscriptions
        // Only clear it when the entire app unmounts
      }
    };
  }, [queryClient]);

  // Mark as read mutation
  const markAsReadMutation = useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', notificationId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  // Mark all as read mutation
  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('user_id', user.id)
        .eq('read', false);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast({
        title: "All notifications marked as read",
      });
    },
  });

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.read) {
      markAsReadMutation.mutate(notification.id);
    }

    // Close the popover
    setOpen(false);

    // Navigate based on notification type
    const metadata = notification.metadata || {};
    
    switch (notification.type) {
      case 'session_request':
      case 'session_accepted':
      case 'session_rejected':
      case 'session_cancelled':
        if (onNavigate) {
          onNavigate('session-requests');
        }
        break;
      
      case 'event_reminder':
      case 'event_registration':
      case 'event_created':
      case 'event_reminder_7_days':
      case 'event_reminder_1_day':
      case 'participant_joined':
      case 'swamiji_message':
        if (onNavigate) {
          onNavigate('events', { eventId: metadata.event_id });
        } else {
          navigate('/calendar');
        }
        break;
      
      case 'question_response':
      case 'question_received':
      case 'question_cancelled':
        if (onNavigate) {
          onNavigate('questions', { questionId: metadata.question_id });
        }
        break;
      
      case 'organization_approval':
        navigate('/organizations');
        break;
      
      default:
        // For unknown types, just mark as read
        break;
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'session_request':
        return '📅';
      case 'session_accepted':
        return '✅';
      case 'session_rejected':
        return '❌';
      case 'session_cancelled':
        return '🚫';
      case 'event_reminder':
        return '⏰';
      case 'event_registration':
        return '🎫';
      case 'event_created':
        return '🎉';
      case 'event_reminder_7_days':
        return '📆';
      case 'event_reminder_1_day':
        return '⏰';
      case 'question_response':
      case 'question_received':
        return '💬';
      case 'question_cancelled':
        return '🚫';
      case 'organization_approval':
        return '🏢';
      case 'ongoing_event':
        return '🔴';
      case 'participant_joined':
        return '👥';
      case 'swamiji_message':
        return '🕉️';
      default:
        return '🔔';
    }
  };

  const handleOngoingEventJoin = (roomId: string) => {
    navigate(`/session/${roomId}`);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {(unreadCount > 0 || ongoingEvents.length > 0) && (
            <Badge 
              variant="destructive" 
              className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
            >
              {(unreadCount + ongoingEvents.length) > 9 ? '9+' : (unreadCount + ongoingEvents.length)}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="end">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-semibold text-lg">Notifications</h3>
          <Button
              variant="outline"
              size="sm"
              onClick={() => markAllAsReadMutation.mutate()}
              disabled={unreadCount === 0 || markAllAsReadMutation.isPending}
              className="gap-2"
            >
              <CheckCheck className="h-4 w-4" />
              Mark all as read
            </Button>
        </div>
        
        <Tabs value={showArchived ? "archived" : "active"} onValueChange={(value) => setShowArchived(value === "archived")} className="w-full">
          <div className="px-4 pt-2">
            <TabsList className="w-auto gap-2 bg-transparent h-auto p-0">
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="archived">Archived</TabsTrigger>
            </TabsList>
          </div>
          
          <TabsContent value="active" className="mt-0">
            <ScrollArea className="h-[400px]">
              {isLoading ? (
                <div className="p-4 text-center text-muted-foreground">
                  Loading notifications...
                </div>
              ) : (
                <div className="divide-y">
                  {/* Ongoing Events Section */}
                  {ongoingEvents && ongoingEvents.length > 0 && (
                    <>
                      <div className="sticky top-0 bg-background px-4 py-2 font-semibold text-sm border-b">
                        🔴 Events Happening Now
                      </div>
                      {ongoingEvents.map((event) => {
                        const eventStartTime = new Date(event.start_datetime);
                        const currentTime = new Date();
                        const timeUntilStart = eventStartTime.getTime() - currentTime.getTime();
                        const minutesUntilStart = timeUntilStart / (1000 * 60);
                        const canJoin = minutesUntilStart <= 10;

                        return (
                          <div
                            key={event.id}
                            className="w-full text-left p-4 hover:bg-accent/50 transition-colors bg-red-50/50"
                          >
                            <div className="flex gap-3">
                              <div className="text-2xl flex-shrink-0">🔴</div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2 mb-1">
                                  <h4 className="font-semibold text-sm line-clamp-1">
                                    {event.title}
                                  </h4>
                                </div>
                                <p className="text-sm text-muted-foreground line-clamp-1 mb-2">
                                  {format(new Date(event.start_datetime), 'MMM d, p')}
                                </p>
                                {event.livekit_room_id && (
                                  <Button
                                    size="sm"
                                    className="bg-green-600 hover:bg-green-700 text-white w-full"
                                    disabled={!canJoin}
                                    onClick={() => handleOngoingEventJoin(event.livekit_room_id)}
                                  >
                                    {canJoin ? 'Join Now' : 'Waiting to Join...'}
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )}

                  {/* Regular Notifications */}
                  {notifications.length === 0 && ongoingEvents.length === 0 ? (
                    <div className="p-8 text-center text-muted-foreground">
                      <Bell className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>No notifications</p>
                    </div>
                  ) : (
                    notifications.map((notification) => (
                      <div
                        key={notification.id}
                        className={`w-full text-left p-4 hover:bg-accent/50 transition-colors ${
                          !notification.read ? 'bg-accent/20' : ''
                        }`}
                      >
                        <div className="flex gap-3">
                          <div className="text-2xl flex-shrink-0">
                            {getNotificationIcon(notification.type)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <button
                                onClick={() => handleNotificationClick(notification)}
                                className="flex-1 text-left"
                              >
                                <h4 className="font-semibold text-sm line-clamp-1">
                                  {notification.title}
                                </h4>
                              </button>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                {!notification.read && (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        markAsReadMutation.mutate(notification.id);
                                      }}
                                    >
                                      Mark as read
                                    </Button>
                                    <div className="h-2 w-2 bg-primary rounded-full mt-1" />
                                  </>
                                )}
                              </div>
                            </div>
                            <button
                              onClick={() => handleNotificationClick(notification)}
                              className="w-full text-left"
                            >
                              <p className="text-sm text-muted-foreground line-clamp-2 mb-1">
                                {notification.message}
                              </p>
                              <span className="text-xs text-muted-foreground">
                                {format(new Date(notification.created_at), 'PPp')}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
          
          <TabsContent value="archived" className="mt-0">
            <ScrollArea className="h-[400px]">
              {isLoading ? (
                <div className="p-4 text-center text-muted-foreground">
                  Loading archived notifications...
                </div>
              ) : notifications.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  <Bell className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No archived notifications</p>
                </div>
              ) : (
                <>
                  {notifications.some(n => !n.read) && (
                    <div className="px-4 py-3 border-b bg-accent/30 sticky top-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => markAllAsReadMutation.mutate()}
                        disabled={markAllAsReadMutation.isPending}
                        className="gap-2 w-full"
                      >
                        <CheckCheck className="h-4 w-4" />
                        Mark all as read
                      </Button>
                    </div>
                  )}
                  <div className="divide-y">
                    {notifications.map((notification) => (
                      <button
                        key={notification.id}
                        onClick={() => handleNotificationClick(notification)}
                        className="w-full text-left p-4 hover:bg-accent/50 transition-colors opacity-75"
                      >
                        <div className="flex gap-3">
                          <div className="text-2xl flex-shrink-0">
                            {getNotificationIcon(notification.type)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-semibold text-sm line-clamp-1 mb-1">
                              {notification.title}
                            </h4>
                            <p className="text-sm text-muted-foreground line-clamp-2 mb-1">
                              {notification.message}
                            </p>
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(notification.created_at), 'PPp')}
                            </span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}
