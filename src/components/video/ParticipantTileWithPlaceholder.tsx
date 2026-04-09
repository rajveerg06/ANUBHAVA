import React, { useEffect, useState } from 'react';
import { ParticipantTile, TrackReferenceOrPlaceholder, useMaybeRoomContext } from '@livekit/components-react';
import { Track } from 'livekit-client';
import { AvatarPlaceholder } from './AvatarPlaceholder';

interface ParticipantTileWithPlaceholderProps {
  trackRef: TrackReferenceOrPlaceholder;
  size?: 'small' | 'medium' | 'large';
}

export function ParticipantTileWithPlaceholder({
  trackRef,
  size = 'large',
}: ParticipantTileWithPlaceholderProps) {
  const participant = trackRef.participant;
  const participantName = participant?.name || '';
  const participantIdentity = participant?.identity || 'unknown';
  // Default to false (show avatar) until we confirm there's actual video
  const [hasVideo, setHasVideo] = useState(false);
  const [trackData, setTrackData] = useState<TrackReferenceOrPlaceholder | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  // Get room context to access activeSpeakers
  const room = useMaybeRoomContext();

  // Get participant role from metadata
  const getParticipantRole = (): string => {
    try {
      const metadata = participant?.metadata ? JSON.parse(participant.metadata) : {};
      return metadata.role || 'participant';
    } catch (e) {
      console.log('[ParticipantTileWithPlaceholder] Error parsing role:', e);
      return 'participant';
    }
  };

  const participantRole = getParticipantRole();
  const isSwamiji = participantRole === 'swamiji' || participantRole === 'speaker';

  // Monitor room's active speakers to detect when this participant is speaking
  useEffect(() => {
    if (!room || !participant) return;

    const handleActiveSpeakersChanged = () => {
      // Check if this participant is in the active speakers list
      const speaking = room.activeSpeakers?.some(speaker => speaker.identity === participant.identity) || false;
      
      if (speaking !== isSpeaking) {
        console.log('[ParticipantTileWithPlaceholder] Speaking state changed for', participantName, ':', speaking);
        setIsSpeaking(speaking);
      }
    };

    // Check immediately
    handleActiveSpeakersChanged();

    // Listen for active speakers changes
    room.on('activeSpeakersChanged', handleActiveSpeakersChanged);
    
    return () => {
      room.off('activeSpeakersChanged', handleActiveSpeakersChanged);
    };
  }, [room, participant, participantName, isSpeaking]);

  useEffect(() => {
    console.log('[ParticipantTileWithPlaceholder] ===== EFFECT RUNNING =====');
    console.log('[ParticipantTileWithPlaceholder] Participant name:', participantName);
    console.log('[ParticipantTileWithPlaceholder] Participant identity:', participantIdentity);
    console.log('[ParticipantTileWithPlaceholder] Participant role:', participantRole);
    console.log('[ParticipantTileWithPlaceholder] Is swamiji/speaker:', isSwamiji);
    console.log('[ParticipantTileWithPlaceholder] Participant object:', participant);
    console.log('[ParticipantTileWithPlaceholder] trackRef:', trackRef);
    
    const videoTrack = (trackRef as TrackReferenceOrPlaceholder & Record<string, unknown>)?.videoTrack;
    const publication = (trackRef as TrackReferenceOrPlaceholder & Record<string, unknown>)?.publication;
    const subscriber = (trackRef as TrackReferenceOrPlaceholder & Record<string, unknown>)?.subscriber;
    const source = (trackRef as TrackReferenceOrPlaceholder & Record<string, unknown>)?.source;
    const isLocal = participant?.isLocal;
    
    // Check participant's camera state
    const isCameraOn = participant?.isCameraEnabled;
    
    console.log('[ParticipantTileWithPlaceholder] videoTrack:', videoTrack);
    console.log('[ParticipantTileWithPlaceholder] publication:', publication);
    console.log('[ParticipantTileWithPlaceholder] subscriber:', subscriber);
    console.log('[ParticipantTileWithPlaceholder] source:', source);
    console.log('[ParticipantTileWithPlaceholder] isLocal:', isLocal);
    console.log('[ParticipantTileWithPlaceholder] isCameraEnabled:', isCameraOn);
    
    // Log all keys in trackRef to see what's available
    console.log('[ParticipantTileWithPlaceholder] trackRef keys:', Object.keys(trackRef || {}));
    
    let isRealVideoTrack = false;
    
    // Allow video for anyone with camera enabled and a valid video track
    // This includes swamijis, speakers, and seekers with camera permission
    if (isCameraOn === true && (videoTrack || publication?.videoTrack)) {
      isRealVideoTrack = true;
    }
    
    console.log('[ParticipantTileWithPlaceholder] Is local:', isLocal);
    console.log('[ParticipantTileWithPlaceholder] Camera enabled:', isCameraOn);
    console.log('[ParticipantTileWithPlaceholder] Is swamiji/speaker:', isSwamiji);
    console.log('[ParticipantTileWithPlaceholder] Additional checks for remote:');
    console.log('[ParticipantTileWithPlaceholder]   - hasVideoTrack:', !!videoTrack);
    console.log('[ParticipantTileWithPlaceholder]   - publication.isSubscribed:', publication?.isSubscribed);
    console.log('[ParticipantTileWithPlaceholder]   - publication.videoTrack:', publication?.videoTrack);
    
    console.log('[ParticipantTileWithPlaceholder] Final isRealVideoTrack:', isRealVideoTrack);
    
    if (isRealVideoTrack) {
      console.log('[ParticipantTileWithPlaceholder] ✅ DECISION: Show VIDEO (swamiji/speaker with camera on)');
    } else {
      console.log('[ParticipantTileWithPlaceholder] ❌ DECISION: Show PLACEHOLDER/AVATAR');
    }
    
    setTrackData(trackRef);
    setHasVideo(isRealVideoTrack);
    
    return () => {
      console.log('[ParticipantTileWithPlaceholder] Cleanup for:', participantName);
    };
  }, [trackRef, participantName, participant, participant?.isLocal, participant?.isCameraEnabled, isSwamiji, participantRole, participantIdentity]);

  console.log('[ParticipantTileWithPlaceholder] RENDER FUNCTION - hasVideo:', hasVideo, 'participantName:', participantName, 'isSpeaking:', isSpeaking);
  
  if (hasVideo) {
    // Show the actual video
    console.log('[ParticipantTileWithPlaceholder] ➤ RENDERING ParticipantTile (video mode)');
    return <ParticipantTile trackRef={trackRef} />;
  }
  
  // Show avatar placeholder
  console.log('[ParticipantTileWithPlaceholder] ➤ RENDERING AvatarPlaceholder with name:', participantName, 'isSpeaking:', isSpeaking);
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        backgroundColor: '#1a1a1a',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <AvatarPlaceholder name={participantName} size={size} isSpeaking={isSpeaking} />
    </div>
  );
}
