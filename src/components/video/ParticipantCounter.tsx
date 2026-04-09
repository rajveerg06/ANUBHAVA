import React, { useMemo } from 'react';
import { useParticipants } from '@livekit/components-react';

interface ParticipantCounterProps {
  children: React.ReactNode;
  className?: string;
  'data-fullscreen'?: string;
}

export function ParticipantCounter({ children, className = '', ...props }: ParticipantCounterProps) {
  const participants = useParticipants();
  
  // Count all participants including self
  const participantCount = useMemo(() => {
    return Math.max(1, participants.length);
  }, [participants.length]);

  return (
    <div 
      className={className}
      data-participant-count={participantCount}
      {...props}
    >
      {children}
    </div>
  );
}
