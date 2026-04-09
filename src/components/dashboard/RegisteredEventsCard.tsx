import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { CheckCircle } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthContext';
import { getEventButtonState } from '@/utils/eventUtils';

type EventWithRegistration = {
  id: string;
  title: string;
  start_datetime: string;
  end_datetime: string;
  livekit_room_id: string | null;
  is_live: boolean;
  event_type: string;  // Keep as string to be compatible with DB queries
  created_by: string;
  registration_required: boolean;
  registered_by_current_user: boolean;
  registration_count: number;
};

interface RegisteredEventsCardProps {
  registeredEventsCount: number;
  registeredEventsDetails: EventWithRegistration[];
  unregisterMutation: {
    mutate: (eventId: string) => void;
    isPending: boolean;
  };
  onNavigateToSession: (roomId: string) => void;
}

export const RegisteredEventsCard: React.FC<RegisteredEventsCardProps> = ({
  registeredEventsCount,
  registeredEventsDetails,
  unregisterMutation,
  onNavigateToSession,
}) => {
  const { user } = useAuth();
  const [registeredOpen, setRegisteredOpen] = React.useState(false);

  return (
    <Popover open={registeredOpen} onOpenChange={setRegisteredOpen}>
      <PopoverTrigger asChild>
        <Card className="cursor-pointer hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Registered Events</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary hover:underline cursor-pointer">
              {registeredEventsCount || 0}
            </div>
            <p className="text-xs text-muted-foreground">Confirmed Registrations</p>
          </CardContent>
        </Card>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="start" className="w-80">
        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
          <h4 className="font-semibold text-sm">Your Registered Events</h4>
          {registeredEventsDetails && registeredEventsDetails.length > 0 ? (
            <div className="space-y-2">
              {registeredEventsDetails.map((event: EventWithRegistration) => {
                const {
                  isOngoing,
                  canJoin,
                  isEventCreator,
                  canStartSession,
                  canStartNow,
                  showClosedMessage,
                  startsSoon
                } = getEventButtonState(event, user);

                const eventStatus = event.registered_by_current_user ? 'REGISTERED' : 'UNREGISTERED';
                const finalDecision = showClosedMessage ? 'SHOW_EVENT_CLOSED' :
                                    canStartSession ? 'SHOW_START_SESSION' :
                                    canJoin ? 'SHOW_JOIN_BUTTON' : 'SHOW_SOON_BUTTON';

                console.log(`REGISTERED ${eventStatus} EVENT: "${event.title}"`, {
                  isEventCreator,
                  registrationRequired: event.registration_required,
                  registeredByCurrentUser: event.registered_by_current_user,
                  canStartSession,
                  showClosedMessage,
                  eventTimeReached: new Date(event.start_datetime) <= new Date(),
                  canStartNow,
                  finalDecision
                });

                return (
                  <div key={event.id} className={`flex items-center justify-between p-2 rounded text-xs border ${startsSoon ? 'bg-amber-50 border-amber-200 dark:bg-amber-950/20' : 'bg-muted/50'}`}>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{event.title}</p>
                      <p className="text-muted-foreground">
                        {new Date(event.start_datetime).toLocaleDateString([], { month: 'short', day: 'numeric' })} •
                        {new Date(event.start_datetime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {(() => {
                        let buttonType = '';
                        if (showClosedMessage) buttonType = 'EVENT_CLOSED';
                        else if (canStartSession) buttonType = 'START_SESSION';
                        else if (canJoin) buttonType = 'JOIN';
                        else buttonType = 'WAITING/SOON';

                        console.log(`REGISTERED RENDER: "${event.title}" -> ${buttonType}`);
                        return null;
                      })()}

                      {showClosedMessage ? (
                        <div className="text-destructive whitespace-nowrap text-xs font-medium">
                          Event Closed
                        </div>
                      ) : canStartSession ? (
                        <Button
                          size="sm"
                          className="bg-purple-600 hover:bg-purple-700 text-white"
                          disabled={!canStartNow}
                          onClick={() => {
                            if (event.livekit_room_id) {
                              onNavigateToSession(event.livekit_room_id);
                            }
                            setRegisteredOpen(false);
                          }}
                        >
                          {canStartNow ? 'Start Session' : 'Waiting'}
                        </Button>
                      ) : canJoin ? (
                        <Button
                          size="sm"
                          variant="default"
                          className="bg-green-600 hover:bg-green-700 text-white"
                          onClick={() => {
                            if (event.livekit_room_id) {
                              onNavigateToSession(event.livekit_room_id);
                            }
                            setRegisteredOpen(false);
                          }}
                        >
                          Join
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="default"
                          className="bg-green-600 hover:bg-green-700 text-white"
                          disabled={true}
                        >
                          Join
                        </Button>
                      )}
                      {!isOngoing && event.registration_required && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          disabled={unregisterMutation.isPending}
                          onClick={() => unregisterMutation.mutate(event.id)}
                        >
                          {unregisterMutation.isPending ? '...' : '×'}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground py-2">No upcoming registered events</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};