import React, { useRef, useEffect } from 'react';
import { useParticipants, useLocalParticipant } from '@livekit/components-react';
import { Hand } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useHandRaiseContext } from '@/contexts/HandRaiseContext';

const DEBUG_LOGS = import.meta.env.VITE_DEBUG_LOGS === 'true';
const debugLog = (...args: unknown[]) => {
  if (DEBUG_LOGS) console.log(...args);
};

export function RaisedHandsIndicator() {
  const participants = useParticipants();
  const { localParticipant } = useLocalParticipant();
  const { toast } = useToast();
  const { getSortedHandRaisedList, handRaisedParticipants, updateFromParticipants } = useHandRaiseContext();
  // Track which identities we've already toasted for to avoid duplicate notifications
  const prevNotifiedRef = useRef<Set<string>>(new Set());

  // Update context with latest participants whenever they change (metadata fallback sync)
  useEffect(() => {
    if (participants.length > 0) {
      updateFromParticipants(participants);
    }
  }, [participants, updateFromParticipants]);

  // Notify facilitator/host when someone raises their hand.
  // Uses handRaisedParticipants (updated via data channel) instead of participant metadata,
  // because raiseHand() broadcasts via data channel and does NOT update LiveKit metadata.
  useEffect(() => {
    if (!localParticipant) return;

    // Check if local participant is host/admin
    let isHost = false;
    try {
      const localMetadata = localParticipant.metadata ? JSON.parse(localParticipant.metadata) : {};
      const role = String(localMetadata.role || '').toLowerCase();
      const displayRole = String(localMetadata.displayRole || '').toLowerCase();
      const hostRoles = new Set([
        'host',
        'swami',
        'swamiji',
        'admin',
        'facilitator',
        'organization_admin',
        'org_admin',
        'superadmin',
        'super_admin',
      ]);
      isHost = hostRoles.has(role) || hostRoles.has(displayRole);
      debugLog('[RaisedHandsIndicator] Role check:', { role, displayRole, isHost });
    } catch (e) {
      console.error('[RaisedHandsIndicator] Error parsing metadata:', e);
      isHost = false;
    }

    if (!isHost) {
      // Do not mark items as "already notified" until this client is recognized as host/admin.
      // Otherwise a late role resolution can permanently suppress alerts.
      debugLog('[RaisedHandsIndicator] Not showing toast - not a host/admin role');
      return;
    }

    // Detect newly raised hands from context state (populated via data channel messages)
    const newEntries = Array.from(handRaisedParticipants.values()).filter(
      p => !prevNotifiedRef.current.has(p.identity)
    );

    // Notify host/facilitator about new raised hands
    if (newEntries.length > 0) {
      debugLog('[RaisedHandsIndicator] New raised hands detected (data channel):', newEntries.length);
      newEntries.forEach(participant => {
        if (participant.identity !== localParticipant.identity) {
          debugLog('[RaisedHandsIndicator] Showing toast for:', participant.name, `(#${participant.order})`);
          toast({
            title: "✋ Hand Raised",
            description: `${participant.name || participant.identity} raised their hand (#${participant.order})`,
            duration: 5000,
          });
        }
      });
    }

    // Update the set of notified identities.
    // Also remove identities that have lowered their hand (so re-raising shows a new toast).
    const currentIdentities = new Set(handRaisedParticipants.keys());
    prevNotifiedRef.current = currentIdentities;
  }, [handRaisedParticipants, localParticipant, toast]);

  const sortedList = getSortedHandRaisedList();
  
  if (sortedList.length === 0) {
    return null;
  }

  return (
    <div className="raised-hands-indicator absolute top-4 left-4 bg-background/90 backdrop-blur-sm border border-border rounded-lg px-3 py-2 shadow-lg z-10">
      <div className="flex items-center gap-2">
        <Hand className="h-4 w-4 text-primary animate-bounce" />
        <span className="text-sm font-medium">Hands Raised</span>
        <Badge variant="secondary" className="h-5 w-5 flex items-center justify-center p-0">
          {sortedList.length}
        </Badge>
      </div>
    </div>
  );
}
