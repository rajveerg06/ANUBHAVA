// Event utility functions
import type { BaseEvent, EventWithRegistration } from '@/types';

export const canJoinEvent = (event: Pick<BaseEvent, 'start_datetime'>) => {
  if (!event.start_datetime) return false;
  const eventStart = new Date(event.start_datetime);
  const currentTime = new Date();
  const timeUntilStart = eventStart.getTime() - currentTime.getTime();
  const minutesUntilStart = timeUntilStart / (1000 * 60);
  return minutesUntilStart <= 10;
};

export const isEventOngoing = (event: Pick<BaseEvent, 'start_datetime' | 'end_datetime'>) => {
  if (!event.start_datetime || !event.end_datetime) return false;
  const eventStart = new Date(event.start_datetime);
  const eventEnd = new Date(event.end_datetime);
  const currentTime = new Date();
  return currentTime >= eventStart && currentTime < eventEnd;
};

export const isEventCompleted = (event: Pick<BaseEvent, 'end_datetime'>) => {
  if (!event.end_datetime) return false;
  const eventEnd = new Date(event.end_datetime);
  const currentTime = new Date();
  return currentTime >= eventEnd;
};

export const getEventButtonState = (
  event: { start_datetime: string; end_datetime: string; created_by?: string; livekit_room_id?: string | null; registered_by_current_user?: boolean; registration_required?: boolean }, 
  user: { id: string } | null
) => {
  const isOngoing = isEventOngoing(event);
  const isCompleted = isEventCompleted(event);
  const canJoinNow = canJoinEvent(event);
  // For registered events, only allow joining when event has actually started
  const eventHasStarted = new Date(event.start_datetime) <= new Date();
  const canJoin = event.livekit_room_id && eventHasStarted && !isCompleted;
  const needsRegister = !event.registered_by_current_user && event.registration_required && !isOngoing && !isCompleted;

  const isEventCreator = user?.id === event.created_by;
  const canStartSession = isEventCreator;
  const eventTimeReached = new Date(event.start_datetime) <= new Date();
  const canStartNow = canStartSession && eventTimeReached;
  const showClosedMessage = isCompleted || (!isEventCreator && event.registration_required && !event.registered_by_current_user);

  return {
    isOngoing,
    isCompleted,
    canJoin,
    needsRegister,
    isEventCreator,
    canStartSession,
    canStartNow,
    showClosedMessage,
    startsSoon: !isOngoing && new Date(event.start_datetime) <= new Date(Date.now() + 60 * 60 * 1000)
  };
};