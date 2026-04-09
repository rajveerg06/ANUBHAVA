import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { useParticipants, useMaybeRoomContext, useLocalParticipant } from '@livekit/components-react';
import type { Participant, RemoteParticipant } from 'livekit-client';
import { RoomEvent, ConnectionState } from 'livekit-client';
import { useToast } from '@/hooks/use-toast';

// Version identifier for production debugging (format: vYYYY-MM-DD)
const VERSION = 'v2026-03-06';
const debugLog = (...args: unknown[]) => {
  console.log(...args);
};

// Message types for hand raise system
interface HandRaisedBroadcast {
  type: 'hand_raised_update' | 'request_hand_raise_state' | 'hand_raise_state_response' | 'grant_permissions' | 'hand_lower_ack';
  participantIdentity?: string;
  participantName?: string;
  timestamp?: number;
  handRaised?: boolean;
  seq?: number;
  participants?: Array<{identity: string; name: string; raisedAt: number}>;
  targetIdentity?: string;
  permissions?: {
    mic?: boolean;
    video?: boolean;
    lowerHand?: boolean;
  };
  [key: string]: unknown;
}

const isHandRaisedBroadcast = (obj: unknown): obj is HandRaisedBroadcast => {
  if (!obj || typeof obj !== 'object') return false;
  const o = obj as Record<string, unknown>;
  return typeof o.type === 'string';
};

export interface HandRaisedParticipant {
  identity: string;
  name: string;
  raisedAt: number;
  order: number;
}

interface PendingAck {
  targetId: string;
  timestamp: number;
  timeout: NodeJS.Timeout;
}

// Simple bounded cache with TTL
class BoundedCache<K, V> {
  private cache = new Map<K, { value: V; timestamp: number }>();
  private maxSize: number;
  private ttl: number;

  constructor(maxSize = 500, ttl = 300000) {
    this.maxSize = maxSize;
    this.ttl = ttl;
  }

  set(key: K, value: V): void {
    this.cleanup();
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    this.cache.set(key, { value, timestamp: Date.now() });
  }

  has(key: K): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return false;
    }
    return true;
  }

  get(key: K): V | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return undefined;
    }
    return entry.value;
  }

  private cleanup(): void {
    const now = Date.now();
    const keysToDelete: K[] = [];
    this.cache.forEach((entry, key) => {
      if (now - entry.timestamp > this.ttl) {
        keysToDelete.push(key);
      }
    });
    keysToDelete.forEach(key => this.cache.delete(key));
  }

  get size(): number {
    return this.cache.size;
  }

  clear(): void {
    this.cache.clear();
  }
}

interface HandRaiseContextType {
  // State (read-only for components)
  handRaisedParticipants: Map<string, HandRaisedParticipant>;
  connectionHealthy: boolean;
  
  // Actions (write operations)
  raiseHand: (participantId: string, participantName: string) => Promise<void>;
  lowerHand: (participantId: string) => Promise<void>;
  grantPermissions: (targetId: string, permissions: { mic?: boolean; video?: boolean; lowerHand?: boolean }) => Promise<void>;
  
  // Data channel helpers (for ParticipantsPanel)
  getDataChannelReadyPromise: () => Promise<void>;
  publishToChannel: (label: string, payload: Uint8Array, options?: { reliable?: boolean }) => Promise<void>;
  
  // Selectors (read operations)
  isHandRaised: (participantId: string) => boolean;
  getQueuePosition: (participantId: string) => number | null;
  getHandRaisedList: () => HandRaisedParticipant[];
  
  // Legacy compatibility (deprecated, will be removed)
  addHandRaised: (identity: string, name: string) => void;
  removeHandRaised: (identity: string) => void;
  getSortedHandRaisedList: () => HandRaisedParticipant[];
  updateFromParticipants: (participants: Participant[]) => void;
}

const HandRaiseContext = createContext<HandRaiseContextType | undefined>(undefined);

// Operation-level retry constants
const MAX_OP_RETRIES = 5;
const OP_RETRY_INTERVAL_MS = 3000;
const MAX_TIMEOUT_RETRIES = 10;

export function HandRaiseProvider({ children }: { children: React.ReactNode }) {
  const [handRaisedParticipants, setHandRaisedParticipants] = useState<Map<string, HandRaisedParticipant>>(new Map());
  const [connectionHealthy, setConnectionHealthy] = useState(true);
  const allParticipants = useParticipants();
  const room = useMaybeRoomContext();
  const { localParticipant } = useLocalParticipant();
  const { toast } = useToast();
  
  // **Centralized State Management** - Single source of truth
  const processedBroadcasts = useRef(new BoundedCache<string, boolean>(500, 300000));
  const currentMeetingId = useRef<string | undefined>(undefined);
  
  // **Sequence Numbers** - Ensure message ordering
  const localSequence = useRef(0);
  const remoteSequences = useRef(new Map<string, number>());
  
  // **Acknowledgments** - Track pending operations
  const pendingAcks = useRef(new Map<string, PendingAck>());
  
  // **Single Listener Flag** - Prevent duplicate listeners
  const listenerAttached = useRef(false);
  
  // **Data Channel Readiness** - Singleton promise pattern (no timeout)
  const dataChannelReadyRef = useRef<Promise<void> | null>(null);
  const dataChannelResolveRef = useRef<(() => void) | null>(null);
  const isDataChannelReady = useRef<boolean>(false);
  // Generation counter — incremented on room change/reconnect to cancel stale init loops
  const initGenerationRef = useRef<number>(0);
  const initGenerationStartedAtRef = useRef<number>(Date.now());
  const activeInitGenerationRef = useRef<number | null>(null);

  // **Helper: Reset data channel gate safely**
  // Centralised so every call-site behaves identically.
  const resetDataChannelGate = useCallback((reason: string, resolvePendingWaiters = false) => {
    if (resolvePendingWaiters && dataChannelResolveRef.current) {
      console.log(`[HandRaiseContext] 🔓 Resolving pending gate waiters before reset (reason: ${reason})`);
      dataChannelResolveRef.current();
    }
    initGenerationRef.current++;
    initGenerationStartedAtRef.current = Date.now();
    activeInitGenerationRef.current = null;
    dataChannelReadyRef.current = null;
    dataChannelResolveRef.current = null;
    isDataChannelReady.current = false;
    console.log(`[HandRaiseContext] 🔄 Gate reset — generation=${initGenerationRef.current}, reason: ${reason}`);
  }, []);

  // **Singleton promise getter** - lazily creates the promise
  const getDataChannelReadyPromise = useCallback((): Promise<void> => {
    if (isDataChannelReady.current) {
      return Promise.resolve();
    }
    if (!dataChannelReadyRef.current) {
      dataChannelReadyRef.current = new Promise<void>((resolve) => {
        dataChannelResolveRef.current = resolve;
      });
    }
    return dataChannelReadyRef.current;
  }, []);
  // **Unified publish wrapper** - logs every publish for debugging
  const publishToChannel = useCallback(async (
    label: string,
    payload: Uint8Array,
    options?: { reliable?: boolean }
  ): Promise<void> => {
    if (!room || !room.localParticipant) {
      throw new Error('Room or local participant not available');
    }
    const ts = Date.now();
    console.log(`[HandRaiseContext] 📤 [PUBLISH] ${label} — sending ${payload.byteLength} byte(s) at ${ts}`);
    try {
      await room.localParticipant.publishData(payload, { reliable: true, ...options });
      console.log(`[HandRaiseContext] ✅ [PUBLISH] ${label} — delivered in ${Date.now() - ts}ms`);
    } catch (err) {
      console.error(`[HandRaiseContext] ❌ [PUBLISH] ${label} — FAILED after ${Date.now() - ts}ms: ${err}`);
      throw err;
    }
  }, [room]);

  // **Phase 1: Proactive data channel initialization** - with generation guard, SCTP warmup deadline, and hang timeout
  const proactiveDataChannelInit = useCallback(async () => {
    if (!room || !room.localParticipant) return;

    const myGeneration = initGenerationRef.current;
    if (activeInitGenerationRef.current === myGeneration) {
      console.log(`[HandRaiseContext] ⏭️ Init already running for generation=${myGeneration}, skipping duplicate start`);
      return;
    }

    activeInitGenerationRef.current = myGeneration;
    initGenerationStartedAtRef.current = Date.now();
    const SCTP_WARMUP_DEADLINE = 35_000;
    const POST_DEADLINE_MAX_RETRIES = 15;
    const PUBLISH_HANG_TIMEOUT = 8_000;

    debugLog(`[HandRaiseContext] [${VERSION}] 🔌 Proactive data channel init started (generation=${myGeneration})`);
    getDataChannelReadyPromise();

    let attempt = 0;
    let timeoutRetries = 0;
    let pcClosedRetries = 0;
    let postDeadlineRetries = 0;
    let unknownRetries = 0;

    try {
      while (true) {
        if (initGenerationRef.current !== myGeneration) {
          debugLog(`[HandRaiseContext] 🛑 Stale init loop detected (generation ${myGeneration} vs current ${initGenerationRef.current}) — exiting`);
          dataChannelResolveRef.current?.();
          return;
        }

        if (room.state !== ConnectionState.Connected) {
          const elapsed = Date.now() - initGenerationStartedAtRef.current;
          console.warn(`[HandRaiseContext] ⚠️ Room not connected during init (state=${room.state}, elapsed=${elapsed}ms) — parking until reconnect`);
          return;
        }

        attempt++;
        try {
          const elapsed = Date.now() - initGenerationStartedAtRef.current;
          debugLog(`[HandRaiseContext] 📤 [INIT] Publishing ping (attempt=${attempt}, elapsed=${elapsed}ms, gen=${myGeneration}, pcClosedRetries=${pcClosedRetries})`);

          await Promise.race([
            room.localParticipant.publishData(new Uint8Array([0]), { reliable: true }),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('publishData-hung: DC still connecting after 8s')), PUBLISH_HANG_TIMEOUT)
            ),
          ]);

          const totalElapsed = Date.now() - initGenerationStartedAtRef.current;
          debugLog(`[HandRaiseContext] ✅ Data channel OPEN — took ${totalElapsed}ms total (${attempt} attempts, gen=${myGeneration})`);
          isDataChannelReady.current = true;
          dataChannelResolveRef.current?.();
          return;
        } catch (err) {
          const elapsed = Date.now() - initGenerationStartedAtRef.current;
          const errMsg = String(err);
          const isPCClosed = errMsg.includes('PC manager') || errMsg.includes('UnexpectedConnectionState') || errMsg.includes('publishData-hung');
          const isTimeout = errMsg.toLowerCase().includes('timeout') && !errMsg.includes('publishData-hung');

          if (isPCClosed) {
            pcClosedRetries++;

            if (elapsed >= SCTP_WARMUP_DEADLINE) {
              postDeadlineRetries++;
              if (postDeadlineRetries > POST_DEADLINE_MAX_RETRIES) {
                console.error(`[HandRaiseContext] ❌ SCTP not open after ${elapsed}ms — exceeded ${POST_DEADLINE_MAX_RETRIES} post-deadline retries. Resolving gate to unblock callers.`);
                isDataChannelReady.current = true;
                dataChannelResolveRef.current?.();
                return;
              }
              console.warn(`[HandRaiseContext] ⏱️ Post-deadline retry ${postDeadlineRetries}/${POST_DEADLINE_MAX_RETRIES} at ${elapsed}ms — waiting 2s`);
              await new Promise(r => setTimeout(r, 2000));
            } else {
              const backoffMs = Math.min(400 * Math.pow(1.5, pcClosedRetries - 1), 2000);
              debugLog(`[HandRaiseContext] ⛔ SCTP warming up — attempt=${attempt} elapsed=${elapsed}ms pcClosedRetries=${pcClosedRetries} — backoff ${Math.round(backoffMs)}ms`);
              await new Promise(r => setTimeout(r, backoffMs));
            }
          } else if (isTimeout) {
            timeoutRetries++;
            if (timeoutRetries > MAX_TIMEOUT_RETRIES) {
              console.error(`[HandRaiseContext] ❌ Server timeout — exceeded max ${MAX_TIMEOUT_RETRIES} retries after ${elapsed}ms. Resolving gate.`);
              isDataChannelReady.current = true;
              dataChannelResolveRef.current?.();
              return;
            }
            const backoffMs = Math.min(1000 * Math.pow(2, timeoutRetries - 1), 30000);
            console.warn(`[HandRaiseContext] ⏱️ Server TIMEOUT attempt=${attempt} at ${elapsed}ms (retry ${timeoutRetries}/${MAX_TIMEOUT_RETRIES}) — backoff ${backoffMs}ms`);
            await new Promise(r => setTimeout(r, backoffMs));
          } else {
            unknownRetries++;
            if (unknownRetries > 10) {
              console.error(`[HandRaiseContext] ❌ Unknown error after ${unknownRetries} retries at ${elapsed}ms — resolving gate to unblock callers. Error: ${err}`);
              isDataChannelReady.current = true;
              dataChannelResolveRef.current?.();
              return;
            }
            debugLog(`[HandRaiseContext] ⏳ Unknown error attempt=${attempt} at ${elapsed}ms (retry ${unknownRetries}/10) — waiting 500ms. Error: ${err}`);
            await new Promise(r => setTimeout(r, 500));
          }
        }
      }
    } finally {
      if (activeInitGenerationRef.current === myGeneration) {
        activeInitGenerationRef.current = null;
      }
    }
  }, [room, getDataChannelReadyPromise]);

  // **Resilient operation publish** — awaits channel ready + retries on failure
  const resilientPublish = useCallback(async (operationName: string, payload: Uint8Array): Promise<void> => {
    // If the channel is not open yet, warn the user
    // If the channel is not open yet, kick off init now and show a brief notice
    if (!isDataChannelReady.current) {
      debugLog(`[HandRaiseContext] ⏳ Data channel not open — triggering init now for operation '${operationName}'`);
      proactiveDataChannelInit(); // lazy init on first use
    }

    const waitStart = Date.now();
    debugLog(`[HandRaiseContext] ⏳ Awaiting data channel ready...`);
    await getDataChannelReadyPromise();
    const waitedMs = Date.now() - waitStart;
    if (waitedMs > 50) {
      debugLog(`[HandRaiseContext] ✅ Data channel became ready — waited ${waitedMs}ms`);
    } else {
      debugLog(`[HandRaiseContext] ✅ Data channel already ready (${waitedMs}ms)`);
    }

    // Retry loop for the actual publish
    for (let attempt = 1; attempt <= MAX_OP_RETRIES; attempt++) {
      try {
        await publishToChannel(`${operationName} (attempt ${attempt}/${MAX_OP_RETRIES})`, payload);
        debugLog(`[HandRaiseContext] ✅ Operation '${operationName}' published successfully on attempt ${attempt}`);
        return;
      } catch (err) {
        console.warn(`[HandRaiseContext] ⚠️ Publish attempt ${attempt} failed: ${err}`);
        if (attempt === MAX_OP_RETRIES) {
          console.error(`[HandRaiseContext] ❌ All retry attempts exhausted for '${operationName}'`);
          throw err;
        }
        // If channel appears stale, reset the ready promise for re-init
        const errMsg = String(err);
        if (errMsg.includes('PC manager') || errMsg.includes('ConnectionState') || errMsg.includes('closed')) {
          console.warn(`[HandRaiseContext] 🔁 Channel appears stale — resetting ready promise for re-init`);
          resetDataChannelGate('stale-channel-detected');
          proactiveDataChannelInit(); // kick off re-init in background
        }
        debugLog(`[HandRaiseContext] ⏳ Retrying in ${OP_RETRY_INTERVAL_MS}ms...`);
        await new Promise(r => setTimeout(r, OP_RETRY_INTERVAL_MS));
        // Re-await the ready promise in case we just reset it above
        await getDataChannelReadyPromise();
      }
    }
  }, [getDataChannelReadyPromise, publishToChannel, proactiveDataChannelInit, resetDataChannelGate, toast]);

  // **Helper: Generate unique message ID**
  const generateMessageId = useCallback((identity: string, timestamp: number, type: string): string => {
    const meetingId = currentMeetingId.current || 'unknown';
    if (meetingId === 'unknown') {
      console.warn('[HandRaiseStore] generateMessageId called with unknown meetingId', {
        identity, type, currentMeetingId: currentMeetingId.current,
        roomAvailable: !!room, roomName: room?.name, roomState: room?.state
      });
    }
    return `${meetingId}:${identity}:${timestamp}:${type}`;
  }, [room]);
  
  // **Helper: Check if message is out of order**
  const isOutOfOrder = useCallback((identity: string, seq: number | undefined): boolean => {
    if (seq === undefined) return false;
    const lastSeq = remoteSequences.current.get(identity) || 0;
    if (seq <= lastSeq) {
      console.warn(`[HandRaiseStore] Out-of-order message from ${identity}: seq=${seq}, lastSeq=${lastSeq}`);
      return true;
    }
    remoteSequences.current.set(identity, seq);
    return false;
  }, []);

  // **Action: Raise Hand**
  const raiseHand = useCallback(async (participantId: string, participantName: string): Promise<void> => {
    const timestamp = Date.now();
    
    debugLog(`[HandRaiseStore] [${VERSION}] ===== RAISE HAND INITIATED =====`);
    debugLog(`[HandRaiseStore] [${VERSION}] INPUT:`, { participantId, participantName, timestamp });
    debugLog(`[HandRaiseStore] [${VERSION}] ROOM STATE:`, {
      roomExists: !!room, roomState: room?.state, roomName: room?.name,
      localParticipantIdentity: room?.localParticipant?.identity,
      remoteParticipantCount: room?.remoteParticipants.size ?? 0,
    });
    
    const seq = ++localSequence.current;
    const messageId = generateMessageId(participantId, timestamp, 'raise');
    
    // Validation
    if (!room) throw new Error('Room not available');
    if (room.state !== ConnectionState.Connected) throw new Error('Room not connected. Please wait for connection to establish.');

    if (!connectionHealthy) {
      console.warn(`[HandRaiseStore] [${VERSION}] CONNECTION UNHEALTHY: Attempting wait-and-retry`);
      let retryCount = 0;
      while (!connectionHealthy && retryCount < 5) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        retryCount++;
      }
      if (!connectionHealthy) throw new Error('Connection is unstable. Please check your network and try again.');
    }

    if (!room.localParticipant) throw new Error('Local participant not available');
    if (!room.localParticipant.publishData) throw new Error('Data channel not ready for publishing');

    // Skip if already processed
    if (processedBroadcasts.current.has(messageId)) {
      debugLog(`[HandRaiseStore] Skipping duplicate raise for ${participantId}`);
      return;
    }
    processedBroadcasts.current.set(messageId, true);

    // Update local state immediately
    setHandRaisedParticipants(prev => {
      const updated = new Map(prev);
      updated.set(participantId, {
        identity: participantId,
        name: participantName,
        raisedAt: timestamp,
        order: prev.size + 1,
      });
      return updated;
    });

    // Prepare broadcast payload
    const payload: HandRaisedBroadcast = {
      type: 'hand_raised_update',
      participantIdentity: participantId,
      participantName,
      timestamp,
      handRaised: true,
      seq,
    };

    try {
      const encoder = new TextEncoder();
      const encodedPayload = encoder.encode(JSON.stringify(payload));
      await resilientPublish(`raise hand for ${participantId}`, encodedPayload);
      debugLog(`[HandRaiseStore] [${VERSION}] ===== RAISE HAND COMPLETED SUCCESSFULLY =====`);
    } catch (error) {
      console.error(`[HandRaiseStore] [${VERSION}] ❌ PUBLISH FAILED:`, error);
      // Rollback local state on failure
      setHandRaisedParticipants(prev => {
        const updated = new Map(prev);
        updated.delete(participantId);
        return updated;
      });
      throw error;
    }
  }, [room, generateMessageId, connectionHealthy, resilientPublish]);

  // **Action: Lower Hand**
  const lowerHand = useCallback(async (participantId: string): Promise<void> => {
    const timestamp = Date.now();
    
    console.log(`[HandRaiseStore] [${VERSION}] ===== LOWER HAND INITIATED =====`);
    console.log(`[HandRaiseStore] [${VERSION}] INPUT:`, { participantId, timestamp });
    
    if (!room) throw new Error('Room not available');
    if (room.state !== ConnectionState.Connected) throw new Error('Room not connected.');

    const seq = ++localSequence.current;
    const messageId = generateMessageId(participantId, timestamp, 'lower');

    if (processedBroadcasts.current.has(messageId)) {
      debugLog(`[HandRaiseStore] Skipping duplicate lower for ${participantId}`);
      return;
    }
    processedBroadcasts.current.set(messageId, true);

    // Setup acknowledgment timeout
    const ackId = `${participantId}:${timestamp}`;
    const timeout = setTimeout(() => {
      console.warn(`[HandRaiseStore] Lower hand ack timeout for ${participantId}`);
      pendingAcks.current.delete(ackId);
    }, 5000);
    pendingAcks.current.set(ackId, { targetId: participantId, timestamp, timeout });

    // Update local state immediately (optimistic)
    setHandRaisedParticipants(prev => {
      const updated = new Map(prev);
      updated.delete(participantId);
      const sorted = Array.from(updated.values()).sort((a, b) => a.raisedAt - b.raisedAt);
      const reordered = new Map<string, HandRaisedParticipant>();
      sorted.forEach((p, index) => {
        reordered.set(p.identity, { ...p, order: index + 1 });
      });
      return reordered;
    });

    const payload: HandRaisedBroadcast = {
      type: 'hand_raised_update',
      participantIdentity: participantId,
      timestamp,
      handRaised: false,
      seq,
    };

    try {
      const encoder = new TextEncoder();
      const encodedPayload = encoder.encode(JSON.stringify(payload));
      await resilientPublish(`lower hand for ${participantId}`, encodedPayload);
      debugLog(`[HandRaiseStore] [${VERSION}] ===== LOWER HAND COMPLETED SUCCESSFULLY =====`);
    } catch (error) {
      console.error(`[HandRaiseStore] [${VERSION}] ❌ PUBLISH FAILED:`, error);
      const ack = pendingAcks.current.get(ackId);
      if (ack) {
        clearTimeout(ack.timeout);
        pendingAcks.current.delete(ackId);
      }
      throw error;
    }
  }, [room, generateMessageId, resilientPublish]);

  // **Action: Grant Permissions (auto-lower hand)**
  const grantPermissions = useCallback(async (
    targetId: string, 
    permissions: { mic?: boolean; video?: boolean; lowerHand?: boolean }
  ): Promise<void> => {
    const timestamp = Date.now();
    
    console.log(`[HandRaiseStore] [${VERSION}] ===== GRANT PERMISSIONS INITIATED =====`);
    console.log(`[HandRaiseStore] [${VERSION}] INPUT:`, { targetId, permissions, timestamp });
    
    if (!room) throw new Error('Room not available');
    if (room.state !== ConnectionState.Connected) throw new Error('Room not connected.');

    const seq = ++localSequence.current;

    const payload: HandRaisedBroadcast = {
      type: 'grant_permissions',
      targetIdentity: targetId,
      timestamp,
      permissions,
      seq,
    };

    try {
      const encoder = new TextEncoder();
      const encodedPayload = encoder.encode(JSON.stringify(payload));
      await resilientPublish(`grant permissions to ${targetId}`, encodedPayload);
      console.log(`[HandRaiseStore] [${VERSION}] ✅ Grant permissions broadcast successful for ${targetId}`);

      if (permissions.lowerHand) {
        await lowerHand(targetId);
      }
      
      console.log(`[HandRaiseStore] [${VERSION}] ===== GRANT PERMISSIONS COMPLETED =====`);
    } catch (error) {
      console.error(`[HandRaiseStore] [${VERSION}] ❌ PUBLISH FAILED:`, error);
      throw error;
    }
  }, [room, lowerHand, resilientPublish]);

  // **Selectors**
  const isHandRaised = useCallback((participantId: string): boolean => {
    return handRaisedParticipants.has(participantId);
  }, [handRaisedParticipants]);

  const getQueuePosition = useCallback((participantId: string): number | null => {
    const participant = handRaisedParticipants.get(participantId);
    return participant ? participant.order : null;
  }, [handRaisedParticipants]);

  const getHandRaisedList = useCallback((): HandRaisedParticipant[] => {
    return Array.from(handRaisedParticipants.values()).sort((a, b) => a.order - b.order);
  }, [handRaisedParticipants]);

  // **Legacy Compatibility Functions** (deprecated)
  const addHandRaised = useCallback((identity: string, name: string) => {
    raiseHand(identity, name).catch(console.error);
  }, [raiseHand]);

  const removeHandRaised = useCallback((identity: string) => {
    lowerHand(identity).catch(console.error);
  }, [lowerHand]);

  const getSortedHandRaisedList = useCallback((): HandRaisedParticipant[] => {
    return getHandRaisedList();
  }, [getHandRaisedList]);

  const updateFromParticipants = useCallback((participants: Participant[]) => {
    setHandRaisedParticipants(prev => {
      const updated = new Map(prev);
      
      participants.forEach(participant => {
        try {
          const metadata = participant.metadata ? JSON.parse(participant.metadata) : {};
          if (metadata.handRaised === true && metadata.handRaisedAt) {
            if (!updated.has(participant.identity)) {
              updated.set(participant.identity, {
                identity: participant.identity,
                name: participant.name || 'Unknown',
                raisedAt: metadata.handRaisedAt,
                order: 0,
              });
            }
          }
        } catch (e) {
          // ignore
        }
      });
      
      const sorted = Array.from(updated.values()).sort((a, b) => a.raisedAt - b.raisedAt);
      const reordered = new Map<string, HandRaisedParticipant>();
      sorted.forEach((participant, index) => {
        reordered.set(participant.identity, { ...participant, order: index + 1 });
      });
      return reordered;
    });
  }, []);

  // **Effect: Cancel stale init loops when room reference changes (LiveKitRoom remount)**
  useEffect(() => {
    if (!room) return;
    resetDataChannelGate('room ref changed', true); // unblock any pending waiters from old room
    listenerAttached.current = false; // allow re-attach on new room
    console.log(`[HandRaiseStore] 🔄 room ref changed — generation bumped to ${initGenerationRef.current}`);
  }, [room, resetDataChannelGate]);

  // **Effect: Initialize meeting ID and cleanup old meeting data**
  useEffect(() => {
    if (!room) return;

    const meetingId = room.name;
    if (!meetingId || meetingId.trim() === '') return;
    
    // Check if this is a new meeting
    if (currentMeetingId.current && currentMeetingId.current !== meetingId) {
      console.log(`[HandRaiseStore] MEETING CHANGED: ${currentMeetingId.current} → ${meetingId}`);
      processedBroadcasts.current.clear();
      remoteSequences.current.clear();
      pendingAcks.current.forEach(ack => clearTimeout(ack.timeout));
      pendingAcks.current.clear();
      setHandRaisedParticipants(new Map());
    }
    
    currentMeetingId.current = meetingId;
    
    const handleConnected = () => {
      resetDataChannelGate('room connected', true);
      debugLog(`[HandRaiseStore] [${VERSION}] Room connected, starting data channel init`);
      setTimeout(() => proactiveDataChannelInit(), 500);
    };
    
    const handleReconnected = () => {
      resetDataChannelGate('room reconnected', true);
      debugLog(`[HandRaiseStore] [${VERSION}] Room reconnected, re-initializing data channel`);
      setTimeout(() => proactiveDataChannelInit(), 500);
    };

    const handleDisconnected = () => {
      resetDataChannelGate('room disconnected', true);
      debugLog(`[HandRaiseStore] [${VERSION}] Room disconnected — data channel gate reset`);
    };
    
    room.on(RoomEvent.Connected, handleConnected);
    room.on(RoomEvent.Reconnected, handleReconnected);
    room.on(RoomEvent.Disconnected, handleDisconnected);

    // If listeners attach after the room is already connected, we may miss the
    // Connected event. Kick off init explicitly to avoid a cold first publish.
    if (room.state === ConnectionState.Connected) {
      handleConnected();
    }
    
    debugLog(`[HandRaiseStore] INITIALIZED: Meeting ID = "${meetingId}"`);
    
    return () => {
      room.off(RoomEvent.Connected, handleConnected);
      room.off(RoomEvent.Reconnected, handleReconnected);
      room.off(RoomEvent.Disconnected, handleDisconnected);
    };
  }, [room, room?.name, proactiveDataChannelInit, resetDataChannelGate]);

  // **Effect: Single Data Channel Listener** - Centralized message handling
  useEffect(() => {
    if (!room || listenerAttached.current) return;

    const handleDataReceived = async (payload: Uint8Array) => {
      try {
        const decoder = new TextDecoder();
        const parsed = JSON.parse(decoder.decode(payload));
        const data: unknown = parsed;
        
        if (!isHandRaisedBroadcast(data)) return;

        console.log('[HandRaiseStore] Received broadcast:', data.type, {
          participantIdentity: data.participantIdentity, seq: data.seq, timestamp: data.timestamp
        });

        // **Handle: hand_raised_update**
        if (data.type === 'hand_raised_update') {
          if (data.participantIdentity) {
            const participantExists = 
              room.localParticipant?.identity === data.participantIdentity ||
              room.remoteParticipants.has(data.participantIdentity);
            if (!participantExists) {
              console.warn(`[HandRaiseStore] Ignoring message for non-existent participant: ${data.participantIdentity}`);
              return;
            }
          }

          if (data.participantIdentity && isOutOfOrder(data.participantIdentity, data.seq)) return;
          
          const messageId = generateMessageId(
            data.participantIdentity || '',
            data.timestamp || Date.now(),
            data.handRaised ? 'raise' : 'lower'
          );
          
          if (processedBroadcasts.current.has(messageId)) return;
          processedBroadcasts.current.set(messageId, true);
          
          setHandRaisedParticipants(prev => {
            const updated = new Map(prev);
            
            if (data.handRaised) {
              updated.set(data.participantIdentity!, {
                identity: data.participantIdentity!,
                name: data.participantName || 'Unknown',
                raisedAt: data.timestamp || Date.now(),
                order: 0,
              });
              console.log(`[HandRaiseStore] Hand raised: ${data.participantIdentity}`);
            } else {
              updated.delete(data.participantIdentity!);
              console.log(`[HandRaiseStore] Hand lowered: ${data.participantIdentity}`);
              
              // Send acknowledgment via publishToChannel
              const ackPayload: HandRaisedBroadcast = {
                type: 'hand_lower_ack',
                participantIdentity: data.participantIdentity,
                timestamp: data.timestamp,
              };
              const encoder = new TextEncoder();
              publishToChannel('hand-lower-ack', encoder.encode(JSON.stringify(ackPayload)))
                .catch(err => console.error('[HandRaiseStore] Failed to send ack:', err));
            }
            
            const sorted = Array.from(updated.values()).sort((a, b) => a.raisedAt - b.raisedAt);
            const reordered = new Map<string, HandRaisedParticipant>();
            sorted.forEach((participant, index) => {
              reordered.set(participant.identity, { ...participant, order: index + 1 });
            });
            return reordered;
          });
        }

        // **Handle: grant_permissions**
        if (data.type === 'grant_permissions') {
          const { targetIdentity, permissions } = data;
          if (targetIdentity === room.localParticipant?.identity && permissions?.lowerHand) {
            console.log('[HandRaiseStore] Received permission to lower hand from admin');
            await lowerHand(targetIdentity);
          }
        }

        // **Handle: hand_lower_ack**
        if (data.type === 'hand_lower_ack') {
          const ackId = `${data.participantIdentity}:${data.timestamp}`;
          const pending = pendingAcks.current.get(ackId);
          if (pending) {
            clearTimeout(pending.timeout);
            pendingAcks.current.delete(ackId);
            console.log(`[HandRaiseStore] Received ack for ${data.participantIdentity}`);
          }
        }
        
        // **Handle: request_hand_raise_state**
        if (data.type === 'request_hand_raise_state') {
          const currentList = Array.from(handRaisedParticipants.values());
          if (currentList.length > 0 && room?.localParticipant) {
            const encoder = new TextEncoder();
            const response = encoder.encode(JSON.stringify({
              type: 'hand_raise_state_response',
              participants: currentList.map(p => ({
                identity: p.identity, name: p.name, raisedAt: p.raisedAt,
              })),
              timestamp: Date.now(),
            }));
            
            publishToChannel('state-response', response)
              .catch(e => console.error('[HandRaiseStore] Failed to send state response:', e));
          }
        }
        
        // **Handle: hand_raise_state_response**
        if (data.type === 'hand_raise_state_response') {
          const participants = data.participants as Array<{identity: string; name: string; raisedAt: number}> || [];
          
          if (Array.isArray(participants)) {
            setHandRaisedParticipants(prev => {
              const updated = new Map(prev);
              participants.forEach(p => {
                if (!updated.has(p.identity)) {
                  updated.set(p.identity, { identity: p.identity, name: p.name, raisedAt: p.raisedAt, order: 0 });
                }
              });
              const sorted = Array.from(updated.values()).sort((a, b) => a.raisedAt - b.raisedAt);
              const reordered = new Map<string, HandRaisedParticipant>();
              sorted.forEach((participant, index) => {
                reordered.set(participant.identity, { ...participant, order: index + 1 });
              });
              return reordered;
            });
          }
        }
      } catch (e) {
        // Silently handle data parsing errors
      }
    };
    
    room.on(RoomEvent.DataReceived, handleDataReceived);
    listenerAttached.current = true;
    console.log(`[HandRaiseStore] [${VERSION}] ✅ Data channel listener attached`);
    
    return () => {
      room.off(RoomEvent.DataReceived, handleDataReceived);
      listenerAttached.current = false;
      console.log('[HandRaiseStore] Data channel listener detached');
    };
  }, [room, isOutOfOrder, generateMessageId, lowerHand, publishToChannel]);

  // **Effect: Clean up state when participants disconnect**
  useEffect(() => {
    if (!room) return;

    const handleParticipantDisconnected = (participant: RemoteParticipant) => {
      console.log(`[HandRaiseStore] Participant disconnected: ${participant.identity}`);
      
      setHandRaisedParticipants(prev => {
        const updated = new Map(prev);
        const wasRemoved = updated.delete(participant.identity);
        if (wasRemoved) {
          const sorted = Array.from(updated.values()).sort((a, b) => a.raisedAt - b.raisedAt);
          const reordered = new Map<string, HandRaisedParticipant>();
          sorted.forEach((p, index) => {
            reordered.set(p.identity, { ...p, order: index + 1 });
          });
          return reordered;
        }
        return updated;
      });
      
      remoteSequences.current.delete(participant.identity);
      const acksToRemove: string[] = [];
      pendingAcks.current.forEach((ack, key) => {
        if (ack.targetId === participant.identity) {
          clearTimeout(ack.timeout);
          acksToRemove.push(key);
        }
      });
      acksToRemove.forEach(key => pendingAcks.current.delete(key));
    };
    
    room.on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected);
    return () => { room.off(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected); };
  }, [room]);

  // **Effect: Cleanup when local participant disconnects (session ends)**
  useEffect(() => {
    if (!room) return;

    const handleRoomDisconnected = () => {
      console.log('[HandRaiseStore] 🧹 Session ended - Cleaning up memory...');
      
      processedBroadcasts.current.clear();
      remoteSequences.current.clear();
      pendingAcks.current.forEach(ack => clearTimeout(ack.timeout));
      pendingAcks.current.clear();
      setHandRaisedParticipants(new Map());
      currentMeetingId.current = undefined;
      
      // Reset data channel promise
      initGenerationRef.current++;
      initGenerationStartedAtRef.current = Date.now();
      activeInitGenerationRef.current = null;
      dataChannelReadyRef.current = null;
      dataChannelResolveRef.current = null;
      isDataChannelReady.current = false;
      console.log('[HandRaiseStore] 🔁 Data channel promise reset (room disconnected)');
      
      console.log('[HandRaiseStore] ✅ Memory cleaned successfully');
    };

    room.on(RoomEvent.Disconnected, handleRoomDisconnected);
    return () => { room.off(RoomEvent.Disconnected, handleRoomDisconnected); };
  }, [room, handRaisedParticipants]);

  // **Effect: Sync state on reconnection**
  useEffect(() => {
    if (!room) return;

    const handleReconnected = () => {
      console.log('[HandRaiseStore] 🔄 Reconnected - syncing state from participant metadata...');
      
      const currentHands = Array.from(room.remoteParticipants.values())
        .filter(p => {
          try {
            const meta = typeof p.metadata === 'string' ? JSON.parse(p.metadata) : (p.metadata || {});
            return meta.handRaised === true;
          } catch { return false; }
        })
        .map((p, index) => ({
          identity: p.identity,
          name: p.name || 'Unknown',
          raisedAt: Date.now(),
          order: index + 1
        }));
      
      console.log(`[HandRaiseStore] Found ${currentHands.length} hands raised after reconnection`);
      setHandRaisedParticipants(new Map(currentHands.map(h => [h.identity, h])));
    };

    room.on(RoomEvent.Reconnected, handleReconnected);
    return () => { room.off(RoomEvent.Reconnected, handleReconnected); };
  }, [room]);

  // **Effect: Monitor connection health**
  useEffect(() => {
    if (!room || !room.engine) return;
    
    const handleConnectionStateChange = () => {
      try {
        const isConnected = room.state === ConnectionState.Connected;
        const wasHealthy = connectionHealthy;
        if (wasHealthy !== isConnected) {
          console.log(`[HandRaiseStore] [${VERSION}] CONNECTION HEALTH: ${wasHealthy} → ${isConnected}`);
          setConnectionHealthy(isConnected);
        }
      } catch (error) {
        console.error(`[HandRaiseStore] Error checking connection health:`, error);
      }
    };
    
    room.on(RoomEvent.ConnectionStateChanged, handleConnectionStateChange);
    const healthCheckInterval = setInterval(handleConnectionStateChange, 2000);
    
    return () => {
      room.off(RoomEvent.ConnectionStateChanged, handleConnectionStateChange);
      clearInterval(healthCheckInterval);
    };
  }, [room, connectionHealthy]);

  // **Effect: Monitor cache health** (runs every 30 seconds)
  useEffect(() => {
    if (!room) return;

    const monitorInterval = setInterval(() => {
      console.log('[HandRaiseStore] Health Monitor:', {
        meetingId: currentMeetingId.current || 'unknown',
        activeParticipants: room.remoteParticipants.size + 1,
        handRaisedCount: handRaisedParticipants.size,
        cacheSize: processedBroadcasts.current.size,
        pendingAcks: pendingAcks.current.size,
        dataChannelReady: isDataChannelReady.current,
      });
    }, 30000);
    
    return () => clearInterval(monitorInterval);
  }, [room, handRaisedParticipants]);

  // **Effect: Sync with participant metadata**
  useEffect(() => {
    if (allParticipants.length > 0) {
      updateFromParticipants(allParticipants);
    }
  }, [allParticipants, updateFromParticipants]);

  // **Effect: Request current hand raise state when joining**
  useEffect(() => {
    if (!room) return;

    const syncHandRaiseState = async () => {
      try {
        if (room.state !== ConnectionState.Connected) {
          console.log(`[HandRaiseStore] [${VERSION}] Skipping state sync request while room state=${room.state}`);
          return;
        }

        const encoder = new TextEncoder();
        const request = encoder.encode(JSON.stringify({
          type: 'request_hand_raise_state',
          timestamp: Date.now(),
        }));
        
        if (room.localParticipant) {
          // Use resilientPublish so sync can survive SCTP warm-up timing.
          await resilientPublish('state-sync-request', request);
          console.log(`[HandRaiseStore] [${VERSION}] ✅ State sync request sent`);
        }
      } catch (e) {
        console.warn(`[HandRaiseStore] [${VERSION}] State sync failed:`, e);
      }
    };

    let timer: ReturnType<typeof setTimeout> | null = null;

    const scheduleSync = () => {
      if (timer) {
        clearTimeout(timer);
      }
      timer = setTimeout(syncHandRaiseState, 500);
    };

    if (room.state === ConnectionState.Connected) {
      scheduleSync();
    }

    room.on(RoomEvent.Connected, scheduleSync);
    room.on(RoomEvent.Reconnected, scheduleSync);

    return () => {
      if (timer) {
        clearTimeout(timer);
      }
      room.off(RoomEvent.Connected, scheduleSync);
      room.off(RoomEvent.Reconnected, scheduleSync);
    };
  }, [room, resilientPublish]);

  return (
    <HandRaiseContext.Provider 
      value={{ 
        // State
        handRaisedParticipants,
        connectionHealthy,
        // Actions
        raiseHand,
        lowerHand,
        grantPermissions,
        // Data channel helpers
        getDataChannelReadyPromise,
        publishToChannel,
        // Selectors
        isHandRaised,
        getQueuePosition,
        getHandRaisedList,
        // Legacy compatibility
        addHandRaised,
        removeHandRaised,
        getSortedHandRaisedList,
        updateFromParticipants,
      }}
    >
      {children}
    </HandRaiseContext.Provider>
  );
}

export function useHandRaiseContext() {
  const context = useContext(HandRaiseContext);
  if (!context) {
    throw new Error('useHandRaiseContext must be used within HandRaiseProvider');
  }
  return context;
}
