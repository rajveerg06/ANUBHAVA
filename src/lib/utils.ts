import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Get user's time zone
export function getUserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch (error) {
    console.warn('Failed to get time zone:', error);
    return 'UTC';
  }
}

// Get user's time zone display name (e.g., "New York" instead of "America/New_York")
export function getUserTimeZoneDisplay(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const zoneParts = zone.split('/');
    return zoneParts[zoneParts.length - 1].replace('_', ' ');
  } catch (error) {
    console.warn('Failed to get time zone display name:', error);
    return 'Local Time';
  }
}

// Format date in user's local time zone
export function formatLocalTime(utcDate: Date | string, options?: Intl.DateTimeFormatOptions): string {
  const date = new Date(utcDate);
  const timeZone = getUserTimeZone();
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone,
    ...options,
  }).format(date);
}

// Get datetime-local input value in user's time zone
export function getLocalDateTimeInput(utcDate: Date | string): string {
  const date = new Date(utcDate);
  const timeZone = getUserTimeZone();
  const formatter = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  });
  const parts = formatter.formatToParts(date);
  const values: Record<string, string> = {};
  parts.forEach(({ type, value }) => {
    values[type] = value;
  });
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

// Convert local datetime input to UTC
export function convertLocalToUTC(localDateTimeString: string): Date {
  // The datetime-local input value is in the format: YYYY-MM-DDTHH:mm
  // This represents a local time without timezone info
  
  // Parse the input string
  const [datePart, timePart] = localDateTimeString.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  
  // Create a Date object - JavaScript automatically interprets this as local time
  // and internally stores it as UTC milliseconds since epoch
  // Example: new Date(2025, 10, 22, 14, 0) for a user in EST (UTC-5)
  // creates a date representing 2:00 PM EST, which is 7:00 PM UTC (19:00)
  // So the .toISOString() will correctly show 2025-11-22T19:00:00.000Z
  const localDate = new Date(year, month - 1, day, hour, minute, 0);
  
  return localDate;
}
