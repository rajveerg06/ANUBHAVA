import React from 'react';
import {
  GridLayout,
  ParticipantTile,
  useTracks,
  FocusLayout,
  FocusLayoutContainer,
  CarouselLayout,
  useParticipants,
  TrackReferenceOrPlaceholder,
} from '@livekit/components-react';
import { Track } from 'livekit-client';
import { useRoleBasedLayout } from '@/hooks/useRoleBasedLayout';
import { usePinnedParticipant } from '@/contexts/PinnedParticipantContext';
import { AvatarPlaceholder } from './AvatarPlaceholder';
import { ParticipantTileWithPlaceholder } from './ParticipantTileWithPlaceholder';
import { getRoleIcon } from '@/lib/constants/roleDisplayNames';
import { Button } from '@/components/ui/button';
import { MapPin, Crown } from 'lucide-react';

interface RoleBasedVideoLayoutProps {
  swamijiOnly?: boolean;
}

export function RoleBasedVideoLayout({ swamijiOnly = false }: RoleBasedVideoLayoutProps) {
  const { layoutType, dominantParticipantIdentity, swamijiIdentities, isCurrentUserSwamiji, dominantParticipantRole } = useRoleBasedLayout();
  const participants = useParticipants();
  
  // Get ALL tracks with placeholders enabled
  const allTracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );

  // Helper function to get swamiji tracks - ensures all swamiji participants are included with placeholders
  const getSwamijiTracks = (): TrackReferenceOrPlaceholder[] => {
    const swamijiParticipants = participants.filter(p => swamijiIdentities.includes(p.identity));
    
    const tracksMap = new Map(allTracks.map(t => [t.participant.identity, t]));
    
    // For each swamiji participant, get the track or create a placeholder reference
    const result = swamijiParticipants.map(participant => {
      const existingTrack = tracksMap.get(participant.identity);
      if (existingTrack) {
        return existingTrack;
      }
      // Return participant as placeholder - LiveKit will render this as a placeholder
      return {
        participant,
        source: Track.Source.Camera,
      } as TrackReferenceOrPlaceholder;
    });
    
    return result;
  };

  // Helper function to get a single participant's track by identity
  const getParticipantTrackHelper = (
    participantIdentity: string,
    allParticipants: ReturnType<typeof useParticipants>,
    tracksArray: TrackReferenceOrPlaceholder[]
  ): TrackReferenceOrPlaceholder | null => {
    const participant = allParticipants.find(p => p.identity === participantIdentity);
    if (!participant) {
      return null;
    }

    const tracksMap = new Map(tracksArray.map(t => [t.participant.identity, t]));
    const track = tracksMap.get(participantIdentity);
    
    if (track) {
      return track;
    }

    // Return participant as placeholder
    return {
      participant,
      source: Track.Source.Camera,
    } as TrackReferenceOrPlaceholder;
  };

  // Helper function to get non-swamji participant tracks (for swamji dashboard showing all participants)
  const getNonSwamijiTracks = (): TrackReferenceOrPlaceholder[] => {
    const nonSwamijiParticipants = participants.filter(p => !swamijiIdentities.includes(p.identity));
    
    const tracksMap = new Map(allTracks.map(t => [t.participant.identity, t]));
    
    // For each non-swamji participant, get the track or create a placeholder reference
    const result = nonSwamijiParticipants.map(participant => {
      const existingTrack = tracksMap.get(participant.identity);
      if (existingTrack) {
        return existingTrack;
      }
      return {
        participant,
        source: Track.Source.Camera,
      } as TrackReferenceOrPlaceholder;
    });
    
    console.log('[RoleBasedVideoLayout] Final non-swamji tracks count:', result.length);
    return result;
  };

  // console.log('RoleBasedVideoLayout: Rendering with', {
  //   layoutType,
  //   dominantParticipantIdentity,
  //   swamijiIdentities,
  //   isCurrentUserSwamiji,
  //   participantCount: participants.length,
  //   trackCount: allTracks.length
  // });

  // Get swamiji tracks once for use across all layouts
  const swamijiTracks = getSwamijiTracks();

  // Pinned participant - if set, prefer this participant as main across layouts
  const { pinnedParticipantIdentity } = usePinnedParticipant();
  const pinnedTrack = pinnedParticipantIdentity
    ? getParticipantTrackHelper(pinnedParticipantIdentity, participants, allTracks)
    : null;

  // Swamiji-only view: render first swamiji track (or fallback) full width
  if (swamijiOnly) {
    let trackRef: TrackReferenceOrPlaceholder | null = swamijiTracks[0] || null;

    if (!trackRef && allTracks.length > 0) {
      trackRef = allTracks[0];
    }

    if (!trackRef && participants.length > 0) {
      const p = participants[0];
      trackRef = {
        participant: p,
        source: Track.Source.Camera,
      } as TrackReferenceOrPlaceholder;
    }

    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'stretch' }}>
        {trackRef ? (
          <div style={{ flex: 1, minHeight: 0 }}>
            <ParticipantTileWithPlaceholder trackRef={trackRef} />
          </div>
        ) : (
          <div className="flex items-center justify-center h-full w-full text-center text-muted-foreground">
            No video available
          </div>
        )}
      </div>
    );
  }

  // Carousel layout for Org Admin - show main video + carousel below
  if (layoutType === 'carousel') {
    console.log('[RoleBasedVideoLayout] CAROUSEL layout for org_admin');
    
    if (participants.length === 0) {
      return (
        <div className="flex items-center justify-center h-full w-full text-center">
          <div className="space-y-4">
            <div className="text-2xl font-semibold text-muted-foreground">Waiting for participants...</div>
            <div className="text-sm text-muted-foreground">No participants in session yet</div>
          </div>
        </div>
      );
    }

    // Get tracks for all participants
    const allCarouselTracks = participants
      .map(participant => getParticipantTrackHelper(participant.identity, participants, allTracks))
      .filter((track) => track !== null) as TrackReferenceOrPlaceholder[];

    // Use dominant participant as main video if available, otherwise prefer first swamiji
    let mainTrack: TrackReferenceOrPlaceholder | null = null;
    
    // If a participant is pinned by the user, use them as main regardless of active speaker
    if (pinnedTrack) {
      mainTrack = pinnedTrack;
      console.log('[RoleBasedVideoLayout] CAROUSEL layout - Using pinned participant as main:', pinnedParticipantIdentity);
    } else if (dominantParticipantIdentity) {
      // Use the dominant participant (active speaker with mic on)
      mainTrack = allCarouselTracks.find(t => t.participant.identity === dominantParticipantIdentity) || null;
      console.log('[RoleBasedVideoLayout] CAROUSEL layout - Using dominant participant as main:', dominantParticipantIdentity);
    }
    
    // Fallback: Prefer first swamiji if available and no dominant participant
    if (!mainTrack) {
      const firstSwamiji = allCarouselTracks.find(t => swamijiIdentities.includes(t.participant.identity));
      if (firstSwamiji) {
        mainTrack = firstSwamiji;
        console.log('[RoleBasedVideoLayout] CAROUSEL layout - No dominant participant, using first swamiji:', firstSwamiji.participant.identity);
      } else if (allCarouselTracks.length > 0) {
        mainTrack = allCarouselTracks[0];
        console.log('[RoleBasedVideoLayout] CAROUSEL layout - No swamiji available, using first participant:', mainTrack.participant.identity);
      }
    }

    // Get carousel tracks (all except main)
    const carouselTracks = mainTrack 
      ? allCarouselTracks.filter(t => t.participant.identity !== mainTrack.participant.identity)
      : allCarouselTracks;

    return (
      <div style={{ display: 'flex', flexDirection: 'row', height: '100%', width: '100%', gap: '0', position: 'relative', zIndex: 0 }}>
        {/* Main video area - left side, full height */}
        <div style={{ 
          flex: '1', 
          overflow: 'hidden', 
          backgroundColor: '#1a1a1a', 
          position: 'relative', 
          zIndex: 1, 
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column'
        }}>
          {mainTrack ? (
            <div style={{ width: '100%', height: '100%', overflow: 'hidden', minHeight: 0 }}>
              <ParticipantTileWithPlaceholder trackRef={mainTrack} />
            </div>
          ) : (
            <div className="flex items-center justify-center h-full w-full text-center text-muted-foreground">
              No video available
            </div>
          )}
          
          {/* Main speaker label */}
          {mainTrack && (
            <div style={{
              position: 'absolute',
              bottom: '16px',
              left: '16px',
              backgroundColor: 'rgba(0, 0, 0, 0.7)',
              color: '#ffffff',
              padding: '8px 16px',
              borderRadius: '4px',
              fontSize: '14px',
              fontWeight: '600',
              zIndex: 10,
              maxWidth: '40%',
              textOverflow: 'ellipsis',
              overflow: 'hidden',
              whiteSpace: 'nowrap'
            }}>
              {(() => {
                const isSwamji = swamijiIdentities.includes(mainTrack.participant.identity);
                let role: string | undefined;
                try {
                  const metadata = mainTrack.participant.metadata ? JSON.parse(mainTrack.participant.metadata) : {};
                  role = metadata.role;
                } catch (e) {
                  // Fallback to identity prefix detection
                  if (mainTrack.participant.identity.startsWith('host_')) role = 'host';
                  else if (mainTrack.participant.identity.startsWith('organization_admin_')) role = 'organization_admin';
                  else if (mainTrack.participant.identity.startsWith('facilitator_')) role = 'facilitator';
                  else if (mainTrack.participant.identity.startsWith('cohost_')) role = 'cohost';
                }
                const icon = getRoleIcon(role, isSwamji);
                return icon;
              })()} {mainTrack.participant?.name}
            </div>
          )}
        </div>

        {/* Carousel of all participants - right side vertical panel - Hide when only 1 participant */}
        {participants.length > 1 && (
        <div style={{ 
          flex: '0 0 300px',
          overflow: 'auto',
          backgroundColor: '#f5f5f5',
          borderLeft: '2px solid #cccccc',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          justifyContent: 'flex-start',
          gap: '8px',
          padding: '12px',
          position: 'relative',
          zIndex: 0,
          minHeight: 0,
          maxHeight: '100%'
        }}>
          {carouselTracks.map((track) => {
            const isSwamji = swamijiIdentities.includes(track.participant.identity);
            const participant = participants.find(p => p.identity === track.participant.identity);
            const isMicOn = participant?.isMicrophoneEnabled ?? false;
            
            return (
              <div 
                key={track.participant.identity}
                style={{ 
                  flex: '0 0 auto',
                  width: '100%',
                  height: '120px',
                  overflow: 'hidden',
                  backgroundColor: '#ffffff',
                  borderRadius: '8px',
                  border: isSwamji ? '2px solid #FFD700' : '2px solid #d1d5db',
                  position: 'relative',
                  flexShrink: 0,
                  boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
                  transition: 'box-shadow 0.2s, transform 0.2s, border-color 0.2s',
                  cursor: 'pointer'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.boxShadow = '0 4px 10px rgba(0,0,0,0.15)';
                  e.currentTarget.style.transform = 'scale(1.02)';
                  e.currentTarget.style.borderColor = isSwamji ? '#FFD700' : '#9ca3af';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.1)';
                  e.currentTarget.style.transform = 'scale(1)';
                  e.currentTarget.style.borderColor = isSwamji ? '#FFD700' : '#d1d5db';
                }}
              >
                <ParticipantTileWithPlaceholder trackRef={track} size="small" />
                
                {/* Pin Button - Top Left */}
                <PinButtonForCarousel participantIdentity={track.participant.identity} />

                {/* Crown Icon - Top Right for Swamiji */}
                {isSwamji && (
                  <div style={{
                    position: 'absolute',
                    top: '4px',
                    right: '4px',
                    zIndex: 10,
                  }}>
                    <Crown 
                      className="h-5 w-5 text-yellow-500 drop-shadow-lg" 
                      fill="currentColor"
                      style={{
                        filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))',
                      }}
                    />
                  </div>
                )}

                {/* Role Badge - Only for non-Swamiji */}
                {!isSwamji && (
                  <div style={{
                    position: 'absolute',
                    top: '4px',
                    right: '4px',
                    backgroundColor: 'rgba(75, 85, 99, 0.85)',
                    color: '#ffffff',
                    padding: '2px 6px',
                    borderRadius: '3px',
                    fontSize: '9px',
                    fontWeight: 'bold',
                    zIndex: 5,
                    minWidth: '20px',
                    textAlign: 'center'
                  }}>
                    {(() => {
                      let role: string | undefined;
                      try {
                        const metadata = track.participant.metadata ? JSON.parse(track.participant.metadata) : {};
                        role = metadata.role;
                      } catch (e) {
                        // Fallback to identity prefix detection
                        if (track.participant.identity.startsWith('host_')) role = 'host';
                        else if (track.participant.identity.startsWith('organization_admin_')) role = 'organization_admin';
                        else if (track.participant.identity.startsWith('facilitator_')) role = 'facilitator';
                        else if (track.participant.identity.startsWith('cohost_')) role = 'cohost';
                      }
                      return getRoleIcon(role, false);
                    })()}
                  </div>
                )}
                
                {/* Mic Status Indicator */}
                <div style={{
                  position: 'absolute',
                  bottom: '4px',
                  left: '4px',
                  backgroundColor: isMicOn ? 'rgba(34, 197, 94, 0.95)' : 'rgba(107, 114, 128, 0.85)',
                  color: '#ffffff',
                  padding: '2px 4px',
                  borderRadius: '3px',
                  fontSize: '9px',
                  fontWeight: '600',
                  zIndex: 5
                }}>
                  {isMicOn ? '🎙️' : '🔇'}
                </div>
              </div>
            );
          })}
        </div>
        )}
      </div>
    );
  }

  // Grid layout for Swamiji users or when no Swamijis present - only show Swamiji videos
  if (layoutType === 'grid') {
    console.log('[RoleBasedVideoLayout] GRID layout - swamijiTracks count:', swamijiTracks.length);
    
    if (swamijiTracks.length === 0) {
      console.log('[RoleBasedVideoLayout] GRID layout - No swamiji tracks, showing all non-speaker participants with placeholders');
      
      // Show all non-swamiji participants (seekers, attendees, etc.) with placeholders
      const nonSwamijiTracks = getNonSwamijiTracks();
      
      if (nonSwamijiTracks.length === 0) {
        return (
          <div className="flex items-center justify-center h-full w-full text-center">
            <div className="space-y-4">
              <div className="text-2xl font-semibold text-muted-foreground">Waiting for participants...</div>
              <div className="text-sm text-muted-foreground">No video streams available yet</div>
            </div>
          </div>
        );
      }
      
      // Show non-speaker participants with avatar placeholders
      return (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] grid-rows-[repeat(auto-fit,minmax(200px,1fr))] gap-2 p-2 w-full h-full overflow-auto">
          {nonSwamijiTracks.map((trackRef) => (
            <div key={trackRef.participant.identity} className="relative rounded-lg overflow-hidden bg-white shadow-md hover:shadow-lg transition-all">
              <ParticipantTileWithPlaceholder trackRef={trackRef} />
            </div>
          ))}
        </div>
      );
    }
    
    // If only one Swamiji, show full screen instead of grid
    if (swamijiTracks.length === 1) {
      const trackRef = swamijiTracks[0];
      console.log('[RoleBasedVideoLayout] GRID layout - Single swamiji, showing fullscreen');
      console.log('[RoleBasedVideoLayout] Track ref:', trackRef);
      console.log('[RoleBasedVideoLayout] Participant:', trackRef?.participant);
      console.log('[RoleBasedVideoLayout] Participant name:', trackRef?.participant?.name);
      
      // Use wrapper component that handles placeholder display
      return (
        <div style={{ height: '100%', width: '100%' }}>
          <ParticipantTileWithPlaceholder trackRef={trackRef} />
        </div>
      );
    }
    
    return (
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] grid-rows-[repeat(auto-fit,minmax(200px,1fr))] gap-2 p-2 w-full h-full overflow-auto">
        {swamijiTracks.map((trackRef) => (
          <div key={trackRef.participant.identity} className="relative rounded-lg overflow-hidden bg-white shadow-md hover:shadow-lg transition-all">
            <ParticipantTileWithPlaceholder trackRef={trackRef} />
          </div>
        ))}
      </div>
    );
  }

  // Dominant speaker layout - show main speaker (swamiji or participant speaking) + carousel of remaining participants with mics on
  if (layoutType === 'dominant-speaker') {
    console.log('[RoleBasedVideoLayout] ===== DOMINANT-SPEAKER LAYOUT =====');
    console.log('[RoleBasedVideoLayout] 🎤 CONDITION 1: Whoever SPEAKS (active audio) → MAIN LAYOUT');
    console.log('[RoleBasedVideoLayout] 🎙️ CONDITION 2: Others with MICROPHONE ON (not speaking) → CAROUSEL');
    console.log('[RoleBasedVideoLayout] DOMINANT-SPEAKER layout - dominant participant:', dominantParticipantIdentity);
    console.log('[RoleBasedVideoLayout] DOMINANT-SPEAKER layout - dominant participant role:', dominantParticipantRole);
    
    // If user pinned someone, override dominant speaker and use pinned track
    const dominantTrack = pinnedTrack || (dominantParticipantIdentity 
      ? getParticipantTrackHelper(dominantParticipantIdentity, participants, allTracks)
      : null);
    
    if (!dominantTrack) {
      console.log('[RoleBasedVideoLayout] DOMINANT-SPEAKER layout - No track found for dominant participant');
      return (
        <div className="flex items-center justify-center h-full w-full text-center">
          <div className="space-y-4">
            <div className="text-2xl font-semibold text-muted-foreground">Waiting for speaker...</div>
            <div className="text-sm text-muted-foreground">
              {dominantParticipantRole === 'participant' ? 'A participant with doubts is speaking...' : 'No active speaker'}
            </div>
          </div>
        </div>
      );
    }
    
    // Get all participants except current dominant speaker for carousel
    // Show ALL participants regardless of microphone status
    const dominantIdentityForExclusion = pinnedParticipantIdentity || dominantParticipantIdentity;
    const allParticipantsExceptDominant = participants.filter(p => 
      p.identity !== dominantIdentityForExclusion
    );
    
    // Get tracks for carousel - all non-dominant participants
    const carouselTracks = allParticipantsExceptDominant
      .map(participant => getParticipantTrackHelper(participant.identity, participants, allTracks))
      .filter((track) => track !== null) as TrackReferenceOrPlaceholder[];
    
    console.log('[RoleBasedVideoLayout] Participants except dominant:', allParticipantsExceptDominant.length);
    console.log('[RoleBasedVideoLayout] Carousel tracks (all participants):', carouselTracks.map(t => {
      const p = participants.find(x => x.identity === t.participant.identity);
      return { name: t.participant.name, hasMic: p?.isMicrophoneEnabled ?? false };
    }));
    console.log('[RoleBasedVideoLayout] Total carousel tracks:', carouselTracks.length);

    // If there are other participants, show split layout (60% dominant + 40% carousel)
    if (carouselTracks && carouselTracks.length > 0) {
      console.log('[RoleBasedVideoLayout] DOMINANT-SPEAKER with carousel - other participants count:', carouselTracks.length);
      console.log('[RoleBasedVideoLayout] Dominant speaker name:', dominantTrack?.participant?.name);
      return (
        <div style={{ display: 'flex', flexDirection: 'row', height: '100%', width: '100%', gap: '0', position: 'relative', zIndex: 0 }}>
          {/* Main fullscreen video of dominant speaker - left side, full height */}
          <div style={{ 
            flex: '1', 
            overflow: 'hidden', 
            backgroundColor: '#1a1a1a', 
            position: 'relative', 
            zIndex: 1, 
            minHeight: 0
          }}>
            <div style={{ width: '100%', height: '100%', overflow: 'hidden', minHeight: 0 }}>
              <ParticipantTileWithPlaceholder trackRef={dominantTrack} />
            </div>
            {/* Label showing this is the main speaker */}
            <div style={{
              position: 'absolute',
              bottom: '16px',
              left: '16px',
              backgroundColor: 'rgba(0, 0, 0, 0.7)',
              color: '#ffffff',
              padding: '8px 16px',
              borderRadius: '4px',
              fontSize: '14px',
              fontWeight: '600',
              zIndex: 10,
              maxWidth: '40%',
              textOverflow: 'ellipsis',
              overflow: 'hidden',
              whiteSpace: 'nowrap'
            }}>
              {dominantParticipantRole === 'participant' ? '❓' : '🎤'} {dominantTrack?.participant?.name || 'Speaker'}
            </div>
          </div>

          {/* Carousel of all other participants - right side vertical panel */}
          <div style={{ 
            flex: '0 0 300px',
            overflow: 'auto',
            backgroundColor: '#f5f5f5',
            borderLeft: '2px solid #cccccc',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch',
            justifyContent: 'flex-start',
            gap: '8px',
            padding: '12px',
            position: 'relative',
            zIndex: 0,
            minHeight: 0,
            maxHeight: '100%'
          }}>
            {carouselTracks.map((track, index) => {
              // Check if this participant has microphone enabled
              const participant = participants.find(p => p.identity === track.participant.identity);
              const isMicOn = participant?.isMicrophoneEnabled ?? false;
              
              return (
                <div
                  key={`carousel-tile-${track.participant.identity}-${index}`}
                  style={{
                    flex: '0 0 auto',
                    width: '100%',
                    height: '120px',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    backgroundColor: '#ffffff',
                    flexShrink: 0,
                    border: isMicOn ? '2px solid #4a90e2' : '2px solid #d1d5db',
                    position: 'relative',
                    cursor: 'pointer',
                    transition: 'transform 0.2s, border-color 0.2s, box-shadow 0.2s',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.1)'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.boxShadow = '0 4px 10px rgba(0,0,0,0.15)';
                    e.currentTarget.style.transform = 'scale(1.02)';
                    e.currentTarget.style.borderColor = isMicOn ? '#3b82f6' : '#9ca3af';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.1)';
                    e.currentTarget.style.transform = 'scale(1)';
                    e.currentTarget.style.borderColor = isMicOn ? '#4a90e2' : '#d1d5db';
                  }}
                >
                  <ParticipantTileWithPlaceholder trackRef={track} size="small" />
                  {/* Microphone status indicator */}
                  <div style={{
                    position: 'absolute',
                    top: '4px',
                    right: '4px',
                    backgroundColor: isMicOn ? 'rgba(74, 144, 226, 0.95)' : 'rgba(107, 114, 128, 0.85)',
                    color: '#ffffff',
                    padding: '2px 4px',
                    borderRadius: '3px',
                    fontSize: '9px',
                    fontWeight: 'bold',
                    zIndex: 5
                  }}>
                    {isMicOn ? '🎤' : '🔇'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // Single dominant speaker - no carousel needed
    return (
      <div style={{ height: '100%', width: '100%', position: 'relative' }}>
        <ParticipantTileWithPlaceholder trackRef={dominantTrack} />
        {/* Label showing speaker name */}
        <div style={{
          position: 'absolute',
          bottom: '16px',
          left: '16px',
          backgroundColor: 'rgba(0, 0, 0, 0.7)',
          color: '#ffffff',
          padding: '8px 16px',
          borderRadius: '4px',
          fontSize: '14px',
          fontWeight: '600',
          zIndex: 10,
          maxWidth: '80%',
          textOverflow: 'ellipsis',
          overflow: 'hidden',
          whiteSpace: 'nowrap'
        }}>
          {(() => {
            let role: string | undefined;
            try {
              const metadata = dominantTrack?.participant.metadata ? JSON.parse(dominantTrack.participant.metadata) : {};
              role = metadata.role;
            } catch (e) {
              // Fallback to identity prefix detection
              if (dominantTrack?.participant.identity.startsWith('host_')) role = 'host';
              else if (dominantTrack?.participant.identity.startsWith('organization_admin_')) role = 'organization_admin';
              else if (dominantTrack?.participant.identity.startsWith('facilitator_')) role = 'facilitator';
              else if (dominantTrack?.participant.identity.startsWith('cohost_')) role = 'cohost';
            }
            const isSwamji = swamijiIdentities.includes(dominantTrack?.participant.identity || '');
            return getRoleIcon(role, isSwamji);
          })()} {dominantTrack?.participant?.name || 'Speaker'}
        </div>
      </div>
    );
  }

  // Split view of multiple Swamijis - only show Swamiji videos
  if (layoutType === 'swamiji-split') {
    console.log('[RoleBasedVideoLayout] SWAMIJI-SPLIT layout - swamijiTracks count:', swamijiTracks.length);

    if (swamijiTracks.length === 0) {
      console.log('[RoleBasedVideoLayout] SWAMIJI-SPLIT layout - No swamiji tracks, showing waiting message');
      return (
        <div className="flex items-center justify-center h-full w-full text-center">
          <div className="space-y-4">
            <div className="text-2xl font-semibold text-muted-foreground">Waiting for Swamijis...</div>
            <div className="text-sm text-muted-foreground">No Swamiji participants found</div>
          </div>
        </div>
      );
    }

    return (
      <div className="swamiji-split-layout">
        <div className="swamiji-main-grid">
          <GridLayout tracks={swamijiTracks}>
            {swamijiTracks.map((trackRef) => (
              <ParticipantTileWithPlaceholder
                key={trackRef.participant.identity}
                trackRef={trackRef}
              />
            ))}
          </GridLayout>
        </div>
      </div>
    );
  }

  // Collaborative layout for multiple Swamijis - show active speaker fullscreen with others below
  if (layoutType === 'collab') {
    console.log('[RoleBasedVideoLayout] 📺 COLLAB layout detected - swamijiTracks count:', swamijiTracks.length);
    console.log('[RoleBasedVideoLayout] dominantParticipantIdentity:', dominantParticipantIdentity);

    if (swamijiTracks.length === 0) {
      console.log('[RoleBasedVideoLayout] COLLAB layout - No swamiji tracks, showing waiting message');
      return (
        <div className="flex items-center justify-center h-full w-full text-center">
          <div className="space-y-4">
            <div className="text-2xl font-semibold text-muted-foreground">Waiting for participants...</div>
            <div className="text-sm text-muted-foreground">No video streams available yet</div>
          </div>
        </div>
      );
    }

    // Single swamiji in collab view - show fullscreen only
    if (swamijiTracks.length === 1) {
      const trackRef = swamijiTracks[0];
      console.log('[RoleBasedVideoLayout] COLLAB layout - Single swamiji, showing fullscreen');
      return (
        <div style={{ height: '100%', width: '100%', display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: '1', overflow: 'hidden', backgroundColor: '#1a1a1a' }}>
            <ParticipantTileWithPlaceholder trackRef={trackRef} />
          </div>
        </div>
      );
    }

    // Multiple swamijis - show split layout with main speaker and others (both swamijis and non-swamjis) below
    console.log('[RoleBasedVideoLayout] 🎬 COLLAB layout - MULTIPLE SWAMIJIS MODE');
    
    // Get the dominant speaker track - can be ANY participant (swamiji or non-swamji) based on who's speaking
    // If user pinned someone, use pinned participant as dominant
    let dominantTrack: TrackReferenceOrPlaceholder | undefined = undefined;

    if (pinnedTrack) {
      dominantTrack = pinnedTrack;
      console.log('[RoleBasedVideoLayout] 🎬 Using pinned participant as dominant:', pinnedParticipantIdentity);
    } else if (dominantParticipantIdentity) {
      // Try to get dominant track from ANY participant, not just swamijis
      dominantTrack = getParticipantTrackHelper(dominantParticipantIdentity, participants, allTracks) || undefined;
      console.log('[RoleBasedVideoLayout] 🎬 Dominant participant set from hook:', dominantParticipantIdentity);
    }

    // If no dominant participant or track not found, fall back to first swamiji
    if (!dominantTrack && swamijiTracks.length > 0) {
      dominantTrack = swamijiTracks[0];
      console.log('[RoleBasedVideoLayout] 🎬 No dominant participant, using first swamiji:', dominantTrack?.participant.name);
    }

    // Get all OTHER participants (not the dominant one) for carousel - both swamijis and non-swamjis
    const dominantIdentityForExclusion = dominantTrack?.participant.identity;
    const allOtherParticipants = participants.filter(p => p.identity !== dominantIdentityForExclusion);
    const allCarouselTracks = allOtherParticipants
      .map(participant => getParticipantTrackHelper(participant.identity, participants, allTracks))
      .filter((track) => track !== null) as TrackReferenceOrPlaceholder[];

    console.log('[RoleBasedVideoLayout] 🎬 swamijiTracks:', swamijiTracks.map(t => t.participant.name));
    console.log('[RoleBasedVideoLayout] 🎬 Dominant track:', dominantTrack?.participant.name);
    console.log('[RoleBasedVideoLayout] 🎬 Dominant track is swamji:', swamijiIdentities.includes(dominantTrack?.participant.identity || ''));
    console.log('[RoleBasedVideoLayout] 🎬 All other participants (carousel):', allOtherParticipants.map(p => ({ name: p.name, role: swamijiIdentities.includes(p.identity) ? 'swamji' : 'non-swamji' })));
    console.log('[RoleBasedVideoLayout] 🎬 All carousel tracks count:', allCarouselTracks.length);
    console.log('[RoleBasedVideoLayout] 🎬 CAROUSEL SECTION - Will render?', allCarouselTracks && allCarouselTracks.length > 0);

    return (
      <div style={{ display: 'flex', flexDirection: 'row', height: '100%', width: '100%', gap: '0', position: 'relative', zIndex: 0 }}>
        {/* Main fullscreen video of active speaker - left side, full height */}
        <div style={{ flex: '1', overflow: 'hidden', backgroundColor: '#1a1a1a', position: 'relative', zIndex: 1, minHeight: 0 }}>
          {dominantTrack ? (
            <div style={{ width: '100%', height: '100%', overflow: 'hidden', minHeight: 0 }}>
              <ParticipantTileWithPlaceholder trackRef={dominantTrack} />
            </div>
          ) : (
            <div className="flex items-center justify-center h-full w-full text-center text-muted-foreground">
              No dominant track found
            </div>
          )}
        </div>

        {/* Grid of other participants (swamijis + non-swamji participants) - right side vertical panel */}
        {allCarouselTracks && allCarouselTracks.length > 0 ? (
          <div style={{ 
            flex: '0 0 300px',
            overflow: 'auto',
            backgroundColor: '#f5f5f5',
            borderLeft: '2px solid #cccccc',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch',
            justifyContent: 'flex-start',
            gap: '8px',
            padding: '12px',
            position: 'relative',
            zIndex: 0,
            minHeight: 0,
            maxHeight: '100%'
          }}>
            {allCarouselTracks.map((track) => {
              const isSwamji = swamijiIdentities.includes(track.participant.identity);
              return (
                <div 
                  key={track.participant.identity} 
                  style={{ 
                    flex: '0 0 auto',
                    width: '100%',
                    height: '120px',
                    overflow: 'hidden',
                    backgroundColor: '#ffffff',
                    borderRadius: '8px',
                    border: isSwamji ? '2px solid #FFD700' : '2px solid #d1d5db',
                    position: 'relative',
                    flexShrink: 0,
                    boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
                    transition: 'box-shadow 0.2s, transform 0.2s, border-color 0.2s',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.boxShadow = '0 4px 10px rgba(0,0,0,0.15)';
                    e.currentTarget.style.transform = 'scale(1.02)';
                    e.currentTarget.style.borderColor = isSwamji ? '#FFD700' : '#9ca3af';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.1)';
                    e.currentTarget.style.transform = 'scale(1)';
                    e.currentTarget.style.borderColor = isSwamji ? '#FFD700' : '#d1d5db';
                  }}
                >
                  <ParticipantTileWithPlaceholder trackRef={track} size="small" />
                  {/* Icon to distinguish swamji vs non-swamji */}
                  <div style={{
                    position: 'absolute',
                    top: '4px',
                    right: '4px',
                    backgroundColor: 'rgba(0, 0, 0, 0.7)',
                    color: '#ffffff',
                    padding: '2px 6px',
                    borderRadius: '3px',
                    fontSize: '9px',
                    fontWeight: 'bold',
                    zIndex: 5
                  }}>
                    {isSwamji ? '🎤' : '👤'}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <>
            {console.log('[RoleBasedVideoLayout] 🎬 CAROUSEL NOT RENDERED - allCarouselTracks.length=', allCarouselTracks?.length)}
            {null}
          </>
        )}
      </div>
    );
  }

  // Fallback to grid - only show Swamiji videos
  console.log('[RoleBasedVideoLayout] FALLBACK layout - swamijiTracks count:', swamijiTracks.length);
  
  if (swamijiTracks.length === 0) {
    console.log('[RoleBasedVideoLayout] FALLBACK layout - No swamiji tracks, showing waiting message');
    return (
      <div className="flex items-center justify-center h-full w-full text-center">
        <div className="space-y-4">
          <div className="text-2xl font-semibold text-muted-foreground">Waiting for participants...</div>
          <div className="text-sm text-muted-foreground">No video streams available yet</div>
        </div>
      </div>
    );
  }
  
  return (
    <GridLayout tracks={swamijiTracks}>
      {swamijiTracks.map((trackRef) => (
        <ParticipantTileWithPlaceholder
          key={trackRef.participant.identity}
          trackRef={trackRef}
        />
      ))}
    </GridLayout>
  );
}

// Pin button component for carousel tiles
function PinButtonForCarousel({ participantIdentity }: { participantIdentity: string }) {
  const { pinnedParticipantIdentity, setPinnedParticipantIdentity } = usePinnedParticipant();
  const isPinned = pinnedParticipantIdentity === participantIdentity;

  return (
    <div style={{
      position: 'absolute',
      top: '4px',
      left: '4px',
      zIndex: 10,
    }}>
      <Button
        size="icon"
        variant={isPinned ? 'secondary' : 'ghost'}
        onClick={(e) => {
          e.stopPropagation();
          setPinnedParticipantIdentity(isPinned ? null : participantIdentity);
        }}
        className="h-6 w-6 p-0"
        style={{
          backgroundColor: isPinned ? 'rgba(59, 130, 246, 0.95)' : 'rgba(0, 0, 0, 0.4)',
        }}
        title={isPinned ? 'Unpin from main screen' : 'Pin to main screen'}
      >
        <MapPin className={`h-3 w-3 ${isPinned ? 'text-white' : 'text-white'}`} />
      </Button>
    </div>
  );
}