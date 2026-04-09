import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { getEventsForDay, getEventTypeColor, formatTimeWithZone, canJoinEvent, getJoinButtonText } from './eventCalendarUtils';

interface CalendarGridProps {
  currentDate: Date;
  allSessions: any[];
  userRegistrations: any[];
  userRole: string;
  userOrganization: any;
  user: any;
  onEventClick: (event: any) => void;
  navigate: (path: string) => void;
  registerMutation: any;
}

export function CalendarGrid({
  currentDate,
  allSessions,
  userRegistrations,
  userRole,
  userOrganization,
  user,
  onEventClick,
  navigate,
  registerMutation,
}: CalendarGridProps) {
  const calendarDays = React.useMemo(() => {
    const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const monthEnd = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
    const calendarStart = new Date(monthStart);
    calendarStart.setDate(monthStart.getDate() - monthStart.getDay());
    const calendarEnd = new Date(monthEnd);
    calendarEnd.setDate(monthEnd.getDate() + (6 - monthEnd.getDay()));

    const days = [];
    for (let d = new Date(calendarStart); d <= calendarEnd; d.setDate(d.getDate() + 1)) {
      days.push(new Date(d));
    }
    return days;
  }, [currentDate]);

  return (
    <Card>
      <CardContent className="p-6">
        <div className="grid grid-cols-7 gap-2">
          {/* Day headers */}
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div key={day} className="text-center font-semibold text-sm p-2">
              {day}
            </div>
          ))}

          {/* Calendar days */}
          {calendarDays.map((day, index) => {
            const dayEvents = getEventsForDay(day, allSessions);
            const isCurrentMonth = day.getMonth() === currentDate.getMonth();
            const isToday = new Date().toDateString() === day.toDateString();

            return (
              <div
                key={index}
                className={`min-h-[100px] border rounded-lg p-2 ${
                  !isCurrentMonth ? 'bg-muted/30' : ''
                } ${isToday ? 'border-primary border-2' : ''}`}
              >
                <div className={`text-sm font-medium mb-1 ${!isCurrentMonth ? 'text-muted-foreground' : ''}`}>
                  {format(day, 'd')}
                </div>
                <div className="space-y-1">
                  {dayEvents.slice(0, 2).map((event: any) => {
                    const now = new Date();
                    const eventStart = event.start_datetime ? new Date(event.start_datetime) : null;
                    const eventEnd = event.end_datetime ? new Date(event.end_datetime) : null;
                    const isCompleted = eventEnd ? now > eventEnd : false;
                    const isOngoing = eventStart && eventEnd ? now >= eventStart && now <= eventEnd : false;
                    const isUserRegisteredForEvent = event.registered_by_current_user || userRegistrations.some(reg => reg.event_id === event.id);

                    return (
                      <button
                        key={event.id}
                        onClick={() => onEventClick(event)}
                        className={`w-full text-left text-xs p-1 rounded ${getEventTypeColor(event.event_type, event.status)} text-white truncate hover:opacity-80 ${
                          isCompleted ? 'opacity-50' : ''
                        }`}
                      >
                        {event.start_datetime && formatTimeWithZone(event.start_datetime)} {event.title}
                        {isOngoing && !isUserRegisteredForEvent && event.registration_required && event.event_type !== 'private_session' && userRole !== 'swamiji' && userRole !== 'organization_admin' && userRole !== 'facilitator' && (
                          <span className="ml-2 inline-block align-middle">
                            <Badge className="bg-red-600 text-white">Unregistered</Badge>
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {dayEvents.length > 2 && (
                    <EventPopover
                      events={dayEvents}
                      userRegistrations={userRegistrations}
                      userRole={userRole}
                      userOrganization={userOrganization}
                      user={user}
                      onEventClick={onEventClick}
                      navigate={navigate}
                      registerMutation={registerMutation}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

interface EventPopoverProps {
  events: any[];
  userRegistrations: any[];
  userRole: string;
  userOrganization: any;
  user: any;
  onEventClick: (event: any) => void;
  navigate: (path: string) => void;
  registerMutation: any;
}

function EventPopover({
  events,
  userRegistrations,
  userRole,
  userOrganization,
  user,
  onEventClick,
  navigate,
  registerMutation,
}: EventPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="ghost" className="text-xs text-muted-foreground p-1">
          {events.length} events
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-2">
        <div className="space-y-2">
          {events.map((ev: any) => {
            const isUserRegistered = ev.registered_by_current_user || userRegistrations.some(reg => reg.event_id === ev.id);
            const currentRegistrations = ev.registrations?.[0]?.count || 0;
            const isAtCapacity = ev.max_attendees && currentRegistrations >= ev.max_attendees;
            const now = new Date();
            const eventStart = new Date(ev.start_datetime);
            const eventEnd = new Date(ev.end_datetime);
            const isOngoing = now >= eventStart && now <= eventEnd;
            const isCompleted = now > eventEnd;
            const isHost = ev.created_by === user?.id ||
              (userRole === 'organization_admin' &&
               userOrganization?.organization_id === ev.organization_id);

            return (
              <div
                key={ev.id}
                className={`flex items-center justify-between gap-2 p-2 rounded cursor-pointer hover:opacity-90 transition-opacity ${
                  isCompleted
                    ? `${getEventTypeColor(ev.event_type, ev.status)} text-white opacity-50`
                    : `${getEventTypeColor(ev.event_type, ev.status)} text-white`
                }`}
                onClick={() => onEventClick(ev)}
              >
                <div className="flex-1 text-xs truncate">
                  <div className="font-medium">{ev.title} {isOngoing && !isUserRegistered && ev.registration_required && ev.event_type !== 'private_session' && userRole !== 'swamiji' && userRole !== 'organization_admin' && userRole !== 'facilitator' && (
                    <span className="ml-2 inline-block align-middle">
                      <Badge className="bg-red-600 text-white">Unregistered</Badge>
                    </span>
                  )}</div>
                  <div className={`text-[11px] ${isCompleted ? 'text-white/70' : 'text-white/80'}`}>
                    {ev.start_datetime ? formatTimeWithZone(ev.start_datetime) : 'No time'} • {ev.event_type === 'private_session' ? 'Private' : 'Group'}
                    {isCompleted && ' • Completed'}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {ev.event_type !== 'private_session' && !isCompleted && (
                    <>
                      {isHost && ev.livekit_room_id ? (
                        <Button
                          size="sm"
                          disabled={!canJoinEvent(ev)}
                          onClick={(e) => { e.stopPropagation(); navigate(`/session/${ev.livekit_room_id}`); }}
                        >
                          {getJoinButtonText(ev).replace('Join', 'Start')}
                        </Button>
                      ) : userRole === 'swamiji' && !isHost && ev.livekit_room_id ? (
                        <Button
                          size="sm"
                          disabled={!canJoinEvent(ev)}
                          onClick={(e) => { e.stopPropagation(); navigate(`/session/${ev.livekit_room_id}`); }}
                        >
                          Join
                        </Button>
                      ) : userRole !== 'swamiji' && !isHost && isUserRegistered && ev.livekit_room_id ? (
                        <Button
                          size="sm"
                          disabled={!canJoinEvent(ev)}
                          onClick={(e) => { e.stopPropagation(); navigate(`/session/${ev.livekit_room_id}`); }}
                        >
                          Join
                        </Button>
                      ) : userRole !== 'swamiji' && !isHost && !isUserRegistered && ev.registration_required && !isOngoing && !isAtCapacity ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={registerMutation.isPending}
                          onClick={(e) => { e.stopPropagation(); registerMutation.mutate(ev.id); }}
                        >
                          Register
                        </Button>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}