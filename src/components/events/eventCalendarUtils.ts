// EventCalendar utilities and helpers
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth, startOfWeek, endOfWeek } from 'date-fns';
import { formatLocalTime, getLocalDateTimeInput, convertLocalToUTC, getUserTimeZoneDisplay } from '@/lib/utils';
import { canJoinEvent as canJoinEventUtil } from '@/utils/eventUtils';

// Helper to format UTC date in user's local time zone for display
export const formatLocalTimeDisplay = (utcDate: Date | string) => {
  return formatLocalTime(utcDate);
};

// Helper to format time with time zone for calendar grid
export const formatTimeWithZone = (utcDate: Date | string) => {
  const time = formatLocalTime(utcDate, { hour: '2-digit', minute: '2-digit', hour12: false });
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return `${time} ${zone.split('/')[1] || zone}`; // Show abbreviated zone like "IST" or "EST"
};

// Helper to get datetime-local input value in user's time zone
export const getLocalDateTimeInputValue = (utcDate: Date | string) => {
  return getLocalDateTimeInput(utcDate);
};

// Helper to get user's time zone display name
export const getUserTimeZoneDisplayName = () => {
  return getUserTimeZoneDisplay();
};

// Re-export from central utilities
export { canJoinEvent } from '@/utils/eventUtils';

// Helper to get join button text based on event status and time
export const getJoinButtonText = (event: any) => {
  if (!event.start_datetime) {
    return 'No time set';
  }

  const eventEnd = new Date(event.end_datetime);
  const currentTime = new Date();

  // Check if event has already ended
  if (currentTime > eventEnd) {
    return 'Event Completed';
  }

  if (!canJoinEventUtil(event)) {
    const eventStart = new Date(event.start_datetime);
    const timeUntilStart = eventStart.getTime() - currentTime.getTime();
    const minutesUntilStart = Math.ceil(timeUntilStart / (1000 * 60));

    if (minutesUntilStart <= 60) {
      return `Starts in ${minutesUntilStart} minute${minutesUntilStart !== 1 ? 's' : ''}`;
    } else {
      const hoursUntilStart = Math.ceil(minutesUntilStart / 60);
      return `Starts in ${hoursUntilStart} hour${hoursUntilStart !== 1 ? 's' : ''}`;
    }
  }

  return 'Join Session';
};

// Get event type color based on event type and status
export const getEventTypeColor = (type: string, status?: string) => {
  // For private sessions, use status-based colors
  if (type === 'private_session') {
    if (status === 'accepted' || status === 'scheduled' || status === 'active') {
      return 'bg-green-500';
    } else if (status === 'rejected' || status === 'cancelled') {
      return 'bg-red-500';
    } else {
      return 'bg-amber-500'; // pending
    }
  }

  // For group events, use type-based colors
  const colors: Record<string, string> = {
    workshop: 'bg-blue-500',
    satsang: 'bg-purple-500',
    meditation: 'bg-green-500',
    ceremony: 'bg-orange-500',
    lecture: 'bg-pink-500',
    retreat: 'bg-indigo-500',
    other: 'bg-gray-500',
  };
  return colors[type] || colors.other;
};

// Get events for a specific day in calendar
export const getEventsForDay = (day: Date, allSessions: any[]) => {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return allSessions.filter((event: any) => {
    if (!event.start_datetime) return false;

    // Convert UTC event time to user's local timezone for comparison
    const utcDate = new Date(event.start_datetime);

    // Create a date string in user's timezone
    const localDateString = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone,
    }).format(utcDate);

    // Parse the local date string
    const [year, month, dayOfMonth] = localDateString.split('-').map(Number);
    const localDate = new Date(year, month - 1, dayOfMonth);

    // Compare with the calendar day
    return isSameDay(localDate, day);
  });
};

// Calendar date utilities
export const getCalendarDates = (currentDate: Date) => {
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);
  return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
};