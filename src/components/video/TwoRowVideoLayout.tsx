import React from 'react';
import { ParticipantTile } from '@livekit/components-react';
import { TrackReferenceOrPlaceholder } from '@livekit/components-react';
import { ParticipantTileWithPlaceholder } from './ParticipantTileWithPlaceholder';

interface TwoRowVideoLayoutProps {
  swamijiTracks: TrackReferenceOrPlaceholder[]; // Only swamiji role participants
  otherTracks: TrackReferenceOrPlaceholder[]; // All other participants (seekers, org admins, facilitators)
}

export function TwoRowVideoLayout({ swamijiTracks, otherTracks }: TwoRowVideoLayoutProps) {
  return (
    <div className="two-row-video-layout">
      {/* Upper section - Swamiji videos (50% height) - Only swamiji role */}
      <div className="video-upper-section">
        <div className="video-swamiji-grid">
          {swamijiTracks.map((track) => (
            <div key={track.participant.identity} className="video-tile">
              <ParticipantTile trackRef={track} />
            </div>
          ))}
        </div>
      </div>

      {/* Lower section - Other participants (50% height) - seekers, org admins, facilitators - Show with avatars/placeholders */}
      <div className="video-lower-section">
        <div className="video-others-grid">
          {otherTracks.map((track) => (
            <div key={track.participant.identity} className="video-tile">
              <ParticipantTileWithPlaceholder trackRef={track} size="large" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Alternative implementation using Tailwind CSS classes
export function TwoRowVideoLayoutTailwind({ swamijiTracks, otherTracks }: TwoRowVideoLayoutProps) {
  return (
    <div className="flex flex-col w-full h-full bg-gray-900">
      {/* Upper section - Swamiji videos (50% height) - Only swamiji role */}
      <div className="flex-1 w-full p-2 bg-gradient-to-br from-blue-50 to-white border-b border-gray-200">
        <div className="w-full h-full grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] grid-rows-[repeat(auto-fit,minmax(150px,1fr))] gap-3 overflow-y-auto p-1">
          {swamijiTracks.map((track) => (
            <div
              key={track.participant.identity}
              className="relative rounded-xl overflow-hidden bg-white shadow-lg hover:shadow-xl transition-all duration-200 hover:-translate-y-1"
            >
              <ParticipantTile trackRef={track} />
            </div>
          ))}
        </div>
      </div>

      {/* Lower section - Other participants (50% height) - seekers, org admins, facilitators - Show with avatars/placeholders */}
      <div className="flex-1 w-full p-2 bg-gray-50">
        <div className="w-full h-full grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] grid-rows-[repeat(auto-fit,minmax(120px,1fr))] gap-2 overflow-y-auto p-1">
          {otherTracks.map((track) => (
            <div
              key={track.participant.identity}
              className="relative rounded-lg overflow-hidden bg-white shadow-md hover:shadow-lg transition-all duration-200"
            >
              <ParticipantTileWithPlaceholder trackRef={track} size="medium" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}