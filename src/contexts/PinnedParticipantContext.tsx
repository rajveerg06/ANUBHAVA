import React, { createContext, useContext, useState } from 'react';

interface PinnedParticipantContextValue {
  pinnedParticipantIdentity: string | null;
  setPinnedParticipantIdentity: (id: string | null) => void;
  resetPin: () => void;
}

const PinnedParticipantContext = createContext<PinnedParticipantContextValue | undefined>(undefined);

export function PinnedParticipantProvider({ children }: { children: React.ReactNode }) {
  const [pinnedParticipantIdentity, setPinnedParticipantIdentity] = useState<string | null>(null);

  const setPinnedParticipantIdentitySafe = (id: string | null) => {
    setPinnedParticipantIdentity(id);
  };

  const resetPin = () => setPinnedParticipantIdentity(null);

  return (
    <PinnedParticipantContext.Provider value={{ pinnedParticipantIdentity, setPinnedParticipantIdentity: setPinnedParticipantIdentitySafe, resetPin }}>
      {children}
    </PinnedParticipantContext.Provider>
  );
}

export function usePinnedParticipant() {
  const ctx = useContext(PinnedParticipantContext);
  if (!ctx) throw new Error('usePinnedParticipant must be used within a PinnedParticipantProvider');
  return ctx;
}

export default PinnedParticipantContext;
