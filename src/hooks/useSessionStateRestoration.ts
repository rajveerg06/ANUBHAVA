/**
 * useSessionStateRestoration
 * 
 * Restores session state when a user refreshes the LiveKit page.
 * Persists participant state, messages, and permissions to localStorage
 */

import { useEffect } from 'react';

interface SessionState {
  roomId: string;
  participantName: string;
  participantRole: string;
  timestamp: number;
  permissions: {
    microphoneEnabled: boolean;
    cameraEnabled: boolean;
    canRaiseHand: boolean;
    isSpeakerAllowed: boolean;
  };
  messages?: Array<{
    sender: string;
    text: string;
    timestamp: number;
    isSelf: boolean;
  }>;
}

const SESSION_STATE_KEY = 'anubhava_session_state';
const SESSION_STATE_TTL = 60 * 60 * 1000; // 1 hour

/**
 * Save current session state to localStorage
 */
export const saveSessionState = (roomId: string, state: Partial<SessionState>) => {
  try {
    const fullState: SessionState = {
      roomId,
      participantName: state.participantName || 'Guest',
      participantRole: state.participantRole || 'devotee',
      timestamp: Date.now(),
      permissions: {
        microphoneEnabled: state.permissions?.microphoneEnabled ?? false,
        cameraEnabled: state.permissions?.cameraEnabled ?? false,
        canRaiseHand: state.permissions?.canRaiseHand ?? true,
        isSpeakerAllowed: state.permissions?.isSpeakerAllowed ?? false,
      },
      messages: state.messages || [],
    };

    localStorage.setItem(SESSION_STATE_KEY, JSON.stringify(fullState));
    console.log('[SessionStateRestoration] Saved session state with', fullState.messages?.length || 0, 'messages');
  } catch (error) {
    console.error('[SessionStateRestoration] Error saving session state:', error);
  }
};

/**
 * Restore session state from localStorage
 */
export const restoreSessionState = (roomId: string): SessionState | null => {
  try {
    const stored = localStorage.getItem(SESSION_STATE_KEY);
    if (!stored) {
      console.log('[SessionStateRestoration] No stored session state');
      return null;
    }

    const state: SessionState = JSON.parse(stored);

    // Validate that the session state is for the same room
    if (state.roomId !== roomId) {
      console.log('[SessionStateRestoration] Stored state is for different room, clearing');
      clearSessionState();
      return null;
    }

    // Check if state is still valid (not expired)
    const ageMs = Date.now() - state.timestamp;
    if (ageMs > SESSION_STATE_TTL) {
      console.log('[SessionStateRestoration] Stored session state expired');
      clearSessionState();
      return null;
    }

    console.log('[SessionStateRestoration] Restored session state:', state);
    return state;
  } catch (error) {
    console.error('[SessionStateRestoration] Error restoring session state:', error);
    return null;
  }
};

/**
 * Clear session state from localStorage
 */
export const clearSessionState = () => {
  try {
    localStorage.removeItem(SESSION_STATE_KEY);
    console.log('[SessionStateRestoration] Cleared session state');
  } catch (error) {
    console.error('[SessionStateRestoration] Error clearing session state:', error);
  }
};

/**
 * Hook for automatically saving session state
 */
export const useSessionStateRestoration = (roomId: string, isActive: boolean) => {
  useEffect(() => {
    if (!isActive || !roomId) return;

    // Save state periodically while in session
    const saveInterval = setInterval(() => {
      saveSessionState(roomId, {
        participantRole: 'devotee',
        permissions: {
          microphoneEnabled: false,
          cameraEnabled: false,
          canRaiseHand: true,
          isSpeakerAllowed: false,
        },
      });
    }, 30000); // Save every 30 seconds

    return () => clearInterval(saveInterval);
  }, [roomId, isActive]);

  useEffect(() => {
    // Clear state when leaving the session
    return () => {
      clearSessionState();
    };
  }, []);
};

/**
 * Get stored messages for the current session
 */
export const getSavedMessages = (roomId: string) => {
  try {
    const stored = localStorage.getItem(SESSION_STATE_KEY);
    if (!stored) return [];

    const state: SessionState = JSON.parse(stored);

    // Validate that it's for the same room
    if (state.roomId !== roomId) {
      return [];
    }

    // Check if state is not expired
    const ageMs = Date.now() - state.timestamp;
    if (ageMs > SESSION_STATE_TTL) {
      return [];
    }

    console.log('[SessionStateRestoration] Retrieved', state.messages?.length || 0, 'saved messages');
    return state.messages || [];
  } catch (error) {
    console.error('[SessionStateRestoration] Error getting saved messages:', error);
    return [];
  }
};

/**
 * Save messages to session state
 */
export const saveSessionMessages = (roomId: string, messages: SessionState['messages']) => {
  try {
    const stored = localStorage.getItem(SESSION_STATE_KEY);
    let state: SessionState = {
      roomId,
      participantName: 'Guest',
      participantRole: 'devotee',
      timestamp: Date.now(),
      permissions: {
        microphoneEnabled: false,
        cameraEnabled: false,
        canRaiseHand: true,
        isSpeakerAllowed: false,
      },
      messages: [],
    };

    if (stored) {
      state = JSON.parse(stored);
    }

    state.messages = messages;
    state.timestamp = Date.now();

    localStorage.setItem(SESSION_STATE_KEY, JSON.stringify(state));
    console.log('[SessionStateRestoration] Saved', messages?.length || 0, 'messages');
  } catch (error) {
    console.error('[SessionStateRestoration] Error saving messages:', error);
  }
};
