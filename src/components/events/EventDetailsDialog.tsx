import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Clock, MapPin, Video, Users, CheckCircle, Edit2, Save, X, AlertCircle, Check } from 'lucide-react';
import { formatLocalTime, getLocalDateTimeInput, convertLocalToUTC, getUserTimeZoneDisplay } from '@/lib/utils';
import { canJoinEvent, getJoinButtonText } from './eventCalendarUtils';
import { EventDetailsDescription } from './EventDetailsDescription';

interface EventDetailsDialogProps {
  selectedEvent: any;
  onClose: () => void;
  user: any;
  userRole: string;
  userOrganization: any;
  isSelectedEventRegistered: (event?: any) => boolean;
  mutations: any;
}

export function EventDetailsDialog({
  selectedEvent,
  onClose,
  user,
  userRole,
  userOrganization,
  isSelectedEventRegistered,
  mutations,
}: EventDetailsDialogProps) {
  const navigate = useNavigate();
  const [isEditingTime, setIsEditingTime] = useState(false);
  const [editedDateTime, setEditedDateTime] = useState('');
  const [editedDuration, setEditedDuration] = useState('60');

  const {
    registerMutation,
    unregisterMutation,
    cancelEventMutation,
    updateSessionTimeMutation,
    approveSessionMutation,
    rejectSessionMutation,
  } = mutations;

  const handleEditTime = (event: any) => {
    if (event.start_datetime) {
      setEditedDateTime(getLocalDateTimeInput(event.start_datetime));
    }
    setEditedDuration(event.duration_minutes?.toString() || '60');
    setIsEditingTime(true);
  };

  const handleSaveTime = () => {
    if (!editedDateTime || !selectedEvent?.id) return;

    const utcDate = convertLocalToUTC(editedDateTime);
    updateSessionTimeMutation.mutate({
      sessionId: selectedEvent.id,
      scheduledAt: utcDate.toISOString(),
      durationMinutes: parseInt(editedDuration) || 60,
    });
  };

  if (!selectedEvent) return null;

  return (
    <Dialog open={!!selectedEvent} onOpenChange={onClose}>
      <DialogContent className="p-0">
        <DialogHeader className="bg-primary text-primary-foreground rounded-t-lg">
          <DialogTitle className="text-lg font-bold py-4 px-6">{selectedEvent.title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 p-6">
          <EventBadges selectedEvent={selectedEvent} userRole={userRole} isSelectedEventRegistered={isSelectedEventRegistered} />

          <EventDetailsDescription description={selectedEvent.description} selectedEvent={selectedEvent} />

          <EventMetadata selectedEvent={selectedEvent} />

          <EventTimeSection
            selectedEvent={selectedEvent}
            isEditingTime={isEditingTime}
            editedDateTime={editedDateTime}
            editedDuration={editedDuration}
            setEditedDateTime={setEditedDateTime}
            setEditedDuration={setEditedDuration}
            setIsEditingTime={setIsEditingTime}
            handleSaveTime={handleSaveTime}
            updateSessionTimeMutation={updateSessionTimeMutation}
            handleEditTime={handleEditTime}
          />

          <PrivateSessionActions
            selectedEvent={selectedEvent}
            user={user}
            approveSessionMutation={approveSessionMutation}
            rejectSessionMutation={rejectSessionMutation}
            canJoinEvent={canJoinEvent}
            getJoinButtonText={getJoinButtonText}
            navigate={navigate}
          />

          <GroupEventActions
            selectedEvent={selectedEvent}
            user={user}
            userRole={userRole}
            userOrganization={userOrganization}
            isSelectedEventRegistered={isSelectedEventRegistered}
            canJoinEvent={canJoinEvent}
            getJoinButtonText={getJoinButtonText}
            navigate={navigate}
            registerMutation={registerMutation}
            unregisterMutation={unregisterMutation}
          />

          <AdminActions
            selectedEvent={selectedEvent}
            userRole={userRole}
            userOrganization={userOrganization}
            user={user}
            canJoinEvent={canJoinEvent}
            cancelEventMutation={cancelEventMutation}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EventBadges({ selectedEvent, userRole, isSelectedEventRegistered }: any) {
  return (
    <div className="flex items-center gap-2">
      <Badge>{selectedEvent.event_type}</Badge>
      <Badge variant="outline">{selectedEvent.status}</Badge>
      {(() => {
        const now = new Date();
        const eventEnd = new Date(selectedEvent.end_datetime);
        const isCompleted = now > eventEnd;
        return isCompleted ? (
          <Badge variant="secondary" className="bg-gray-500 text-white hover:bg-gray-500">
            ✓ Completed
          </Badge>
        ) : null;
      })()}
      <RegistrationBadge
        selectedEvent={selectedEvent}
        userRole={userRole}
        isSelectedEventRegistered={isSelectedEventRegistered}
      />
    </div>
  );
}

function RegistrationBadge({ selectedEvent, userRole, isSelectedEventRegistered }: any) {
  if (selectedEvent.event_type === 'private_session') return null;

  const now = new Date();
  const start = selectedEvent.start_datetime ? new Date(selectedEvent.start_datetime) : null;
  const end = selectedEvent.end_datetime ? new Date(selectedEvent.end_datetime) : null;
  const isOngoing = start && end ? now >= start && now <= end : false;
  const isRegistered = isSelectedEventRegistered(selectedEvent);

  if (isOngoing && isRegistered) {
    return (
      <Badge variant="outline" className="text-green-600">
        Registered
      </Badge>
    );
  }

  if (isOngoing && !isRegistered && selectedEvent.registration_required && userRole !== 'swamiji' && userRole !== 'organization_admin' && userRole !== 'facilitator') {
    return (
      <Badge variant="destructive" className="bg-red-600 text-white">
        Unregistered
      </Badge>
    );
  }

  return null;
}

function EventMetadata({ selectedEvent }: any) {
  return (
    <div className="space-y-2 text-sm">
      {selectedEvent.event_type !== 'private_session' && selectedEvent.registrations && (
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4" />
          <span>{selectedEvent.registrations[0]?.count || 0} registered</span>
          {selectedEvent.max_attendees && (
            <span className="text-muted-foreground">/ {selectedEvent.max_attendees} max</span>
          )}
        </div>
      )}

      {selectedEvent.is_virtual ? (
        <div className="flex items-center gap-2">
          <Video className="h-4 w-4" />
          <span>Virtual Event</span>
        </div>
      ) : selectedEvent.location && (
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4" />
          <span>{selectedEvent.location}</span>
        </div>
      )}
    </div>
  );
}

function EventTimeSection({ selectedEvent, isEditingTime, editedDateTime, editedDuration, setEditedDateTime, setEditedDuration, setIsEditingTime, handleSaveTime, updateSessionTimeMutation, handleEditTime }: any) {
  const timeFormat: Intl.DateTimeFormatOptions = {
    year: 'numeric' as const,
    month: 'long' as const,
    day: 'numeric' as const,
    hour: 'numeric' as const,
    minute: '2-digit' as const,
    second: '2-digit' as const,
    hour12: true
  };

  if (selectedEvent.event_type !== 'private_session') {
    return (
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4" />
        <span>
          {selectedEvent.start_datetime ? formatLocalTime(selectedEvent.start_datetime, timeFormat) : 'No time set'}
          {selectedEvent.end_datetime && ` - ${formatLocalTime(selectedEvent.end_datetime, timeFormat)}`}
        </span>
      </div>
    );
  }

  return (
    <>
      {!isEditingTime ? (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            <span>
              {selectedEvent.start_datetime ? `${formatLocalTime(selectedEvent.start_datetime, timeFormat)} (${getUserTimeZoneDisplay()})` : 'No time set'}
              {selectedEvent.end_datetime && ` - ${formatLocalTime(selectedEvent.end_datetime, timeFormat)}`}
            </span>
          </div>
          {(selectedEvent.status === 'pending' || selectedEvent.status === 'accepted') && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => handleEditTime(selectedEvent)}
            >
              <Edit2 className="h-3 w-3" />
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2 border p-3 rounded-lg bg-muted/30">
          <div>
            <Label className="text-xs">Date & Time (IST)</Label>
            <Input
              type="datetime-local"
              value={editedDateTime}
              onChange={(e) => setEditedDateTime(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label className="text-xs">Duration (minutes)</Label>
            <Input
              type="number"
              min="15"
              max="480"
              value={editedDuration}
              onChange={(e) => setEditedDuration(e.target.value)}
              className="mt-1"
            />
          </div>
          <div className="flex gap-2 justify-end">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsEditingTime(false)}
            >
              <X className="h-3 w-3 mr-1" />
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSaveTime}
              disabled={updateSessionTimeMutation.isPending || !editedDateTime}
            >
              <Save className="h-3 w-3 mr-1" />
              {updateSessionTimeMutation.isPending ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

function PrivateSessionActions({ selectedEvent, user, approveSessionMutation, rejectSessionMutation, canJoinEvent, getJoinButtonText, navigate }: any) {
  if (selectedEvent.event_type !== 'private_session') return null;

  if (selectedEvent.status === 'pending' && user?.id === selectedEvent.swami?.user_id) {
    return (
      <div className="flex gap-2">
        <Button
          variant="outline"
          className="flex-1 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950"
          onClick={() => rejectSessionMutation.mutate(selectedEvent.id)}
          disabled={rejectSessionMutation.isPending || approveSessionMutation.isPending}
        >
          <AlertCircle className="h-4 w-4 mr-2" />
          {rejectSessionMutation.isPending ? 'Rejecting...' : 'Reject'}
        </Button>
        <Button
          className="flex-1 bg-green-600 hover:bg-green-700"
          onClick={() => approveSessionMutation.mutate(selectedEvent.id)}
          disabled={approveSessionMutation.isPending || rejectSessionMutation.isPending}
        >
          <Check className="h-4 w-4 mr-2" />
          {approveSessionMutation.isPending ? 'Approving...' : 'Approve'}
        </Button>
      </div>
    );
  }

  if (selectedEvent.status === 'accepted') {
    return (
      <Button
        className="w-full"
        onClick={() => {
          if (canJoinEvent(selectedEvent) && selectedEvent.livekit_room_id) {
            navigate(`/session/${selectedEvent.livekit_room_id}`);
          }
        }}
        disabled={!canJoinEvent(selectedEvent)}
      >
        <Video className="h-4 w-4 mr-2" />
        {getJoinButtonText(selectedEvent)}
      </Button>
    );
  }

  return null;
}

function GroupEventActions({ selectedEvent, user, userRole, userOrganization, isSelectedEventRegistered, canJoinEvent, getJoinButtonText, navigate, registerMutation, unregisterMutation }: any) {
  if (selectedEvent.event_type === 'private_session') return null;

  const now = new Date();
  const eventStart = new Date(selectedEvent.start_datetime);
  const eventEnd = new Date(selectedEvent.end_datetime);
  const isOngoing = now >= eventStart && now <= eventEnd;
  const isCompleted = now > eventEnd;

  return (
    <div className="space-y-2">
      {selectedEvent.created_by === user?.id ||
        (userRole === 'organization_admin' && userOrganization?.organization_id === selectedEvent.organization_id) ? (
        <Button
          className="w-full"
          onClick={() => {
            if (canJoinEvent(selectedEvent) && selectedEvent.livekit_room_id) {
              navigate(`/session/${selectedEvent.livekit_room_id}`);
            }
          }}
          disabled={!canJoinEvent(selectedEvent)}
        >
          <Video className="h-4 w-4 mr-2" />
          {getJoinButtonText(selectedEvent).replace('Join', 'Start')}
        </Button>
      ) : userRole === 'swamiji' ? (
        <Button
          className="w-full"
          onClick={() => {
            if (canJoinEvent(selectedEvent) && selectedEvent.livekit_room_id) {
              navigate(`/session/${selectedEvent.livekit_room_id}`);
            }
          }}
          disabled={!canJoinEvent(selectedEvent)}
        >
          <Video className="h-4 w-4 mr-2" />
          {getJoinButtonText(selectedEvent)}
        </Button>
      ) : selectedEvent.registration_required && isSelectedEventRegistered(selectedEvent) ? (
        <>
          <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
            <CheckCircle className="h-4 w-4" />
            <span>You are registered for this event</span>
          </div>
          {isCompleted ? (
            <Button
              variant="secondary"
              className="w-full"
              disabled
            >
              ✓ Event Completed
            </Button>
          ) : (
            <Button
              className="w-full"
              onClick={() => {
                if (canJoinEvent(selectedEvent) && selectedEvent.livekit_room_id) {
                  navigate(`/session/${selectedEvent.livekit_room_id}`);
                }
              }}
              disabled={!canJoinEvent(selectedEvent)}
            >
              <Video className="h-4 w-4 mr-2" />
              {getJoinButtonText(selectedEvent)}
            </Button>
          )}
          <Button
            variant="outline"
            className="w-full"
            onClick={(e) => { e.stopPropagation(); unregisterMutation.mutate(selectedEvent.id); }}
            disabled={unregisterMutation.isPending || now >= eventStart}
          >
            {unregisterMutation.isPending ? 'Unregistering...' : 'Cancel Registration'}
          </Button>
        </>
      ) : (
        <>
          {isCompleted ? (
            <Button
              variant="secondary"
              className="w-full"
              disabled
            >
              ✓ Event Completed
            </Button>
          ) : isOngoing && selectedEvent.registration_required ? (
            <div className="text-red-600 dark:text-red-400 text-sm font-medium">
              Event Closed
            </div>
          ) : isOngoing ? (
            selectedEvent.livekit_room_id ? (
              <Button
                className="w-full"
                onClick={() => {
                  if (canJoinEvent(selectedEvent) && selectedEvent.livekit_room_id) {
                    navigate(`/session/${selectedEvent.livekit_room_id}`);
                  }
                }}
                disabled={!canJoinEvent(selectedEvent)}
              >
                <Video className="h-4 w-4 mr-2" />
                Join Live
              </Button>
            ) : (
              <span className="text-sm text-muted-foreground">No session link available</span>
            )
          ) : selectedEvent.registration_required ? (
            <Button
              className="w-full"
              onClick={() => registerMutation.mutate(selectedEvent.id)}
              disabled={registerMutation.isPending || !user || isCompleted}
            >
              {registerMutation.isPending ? 'Registering...' : 'Register for Event'}
            </Button>
          ) : (
            selectedEvent.livekit_room_id ? (
              <Button
                className="w-full"
                onClick={() => {
                  if (canJoinEvent(selectedEvent) && selectedEvent.livekit_room_id) {
                    navigate(`/session/${selectedEvent.livekit_room_id}`);
                  }
                }}
                disabled={!canJoinEvent(selectedEvent)}
              >
                <Video className="h-4 w-4 mr-2" />
                {isOngoing ? 'Join Live' : getJoinButtonText(selectedEvent)}
              </Button>
            ) : (
              <div className="text-sm text-muted-foreground">No registration required</div>
            )
          )}
        </>
      )}
    </div>
  );
}

function AdminActions({ selectedEvent, userRole, userOrganization, user, canJoinEvent, cancelEventMutation }: any) {
  if (userRole !== 'organization_admin' || selectedEvent.status === 'cancelled' || canJoinEvent(selectedEvent)) return null;

  const now = new Date();
  const eventStart = new Date(selectedEvent.start_datetime);
  const eventEnd = new Date(selectedEvent.end_datetime);
  const isOngoing = now >= eventStart && now <= eventEnd;
  const isCompleted = now > eventEnd;

  if (isCompleted) {
    return (
      <div className="mt-4 pt-4 border-t">
        <Button
          variant="secondary"
          className="w-full"
          disabled
        >
          ✓ Event Completed
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-4 pt-4 border-t">
      <Button
        variant="destructive"
        className="w-full"
        onClick={() => {
          if (confirm('Are you sure you want to delete this event? This action cannot be undone.')) {
            cancelEventMutation.mutate(selectedEvent.id);
          }
        }}
        disabled={cancelEventMutation.isPending || isOngoing}
        title={isOngoing ? 'Cannot delete while event is ongoing' : ''}
      >
        {cancelEventMutation.isPending ? 'Deleting...' : 'Delete Event'}
      </Button>
    </div>
  );
}