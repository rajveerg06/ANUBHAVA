import React from 'react';

interface EventDetailsDescriptionProps {
  description: string;
  // pass full event so we can resolve display names (swami, seeker, created_by_user)
  selectedEvent?: any;
}

/**
 * Parses event description for Swamiji/cohost/host info and renders a clean summary.
 */
export function EventDetailsDescription({ description, selectedEvent }: EventDetailsDescriptionProps) {
  // Extract cohost and swamiji info from description
  const cohostsMatch = description.match(/\[VIDEO_SESSION_COHOSTS: ([^\]]+)\]/);
  const cohostNamesMatch = description.match(/\[COHOST_NAMES: ([^\]]+)\]/);
  const mainDescription = description.split('\n\n[VIDEO_SESSION_COHOSTS:')[0].trim();

  const cohostIds = cohostsMatch ? cohostsMatch[1].split(',').map(s => s.trim()).filter(Boolean) : [];
  const cohostNames = cohostNamesMatch ? cohostNamesMatch[1].split(',').map(s => s.trim()).filter(Boolean) : [];

  // Resolve host display name from available event fields (prefer readable names)
  const hostName = selectedEvent?.swami?.full_name
    || selectedEvent?.created_by_user?.full_name
    || selectedEvent?.seeker?.full_name
    || (selectedEvent?.created_by ? `Host (ID: ${selectedEvent.created_by})` : null);

  return (
    <div className="space-y-1">
      {mainDescription && <p className="text-muted-foreground whitespace-pre-line">{mainDescription}</p>}

      {(cohostNames.length > 0 || cohostIds.length > 0) && (
        <div className="text-sm mt-2">
          <div className="font-medium text-foreground">Swamiji(s): <span className="font-normal">{cohostNames.length > 0 ? cohostNames.join(', ') : cohostIds.join(', ')}</span></div>
        </div>
      )}

      {hostName && (
        <div className="text-sm text-muted-foreground">Host: {hostName}</div>
      )}

      {selectedEvent?.organization?.name && (
        <div className="text-sm text-muted-foreground">Organization: {selectedEvent.organization.name}</div>
      )}
    </div>
  );
}