// Global event registry and debouncing utilities
const globalEventRegistry = new Map<string, { handler: (...args: unknown[]) => void; lastCall: number; timeoutId?: NodeJS.Timeout }>();

export function registerGlobalEvent(eventId: string, handler: (...args: unknown[]) => void, debounceMs: number = 1000) {
  if (globalEventRegistry.has(eventId)) {
    console.log(`Event ${eventId} already registered globally`);
    return;
  }

  const debouncedHandler = (...args: unknown[]) => {
    const now = Date.now();
    const existing = globalEventRegistry.get(eventId);

    if (existing && (now - existing.lastCall) < debounceMs) {
      // Clear existing timeout and set new one
      if (existing.timeoutId) {
        clearTimeout(existing.timeoutId);
      }

      const timeoutId = setTimeout(() => {
        console.log(`Executing debounced event: ${eventId}`);
        handler(...args);
        const reg = globalEventRegistry.get(eventId);
        if (reg) reg.lastCall = Date.now();
      }, debounceMs);

      existing.timeoutId = timeoutId;
      return;
    }

    console.log(`Executing immediate event: ${eventId}`);
    handler(...args);

    globalEventRegistry.set(eventId, {
      handler: debouncedHandler,
      lastCall: now
    });
  };

  globalEventRegistry.set(eventId, {
    handler: debouncedHandler,
    lastCall: 0
  });

  return debouncedHandler;
}

export function unregisterGlobalEvent(eventId: string) {
  const existing = globalEventRegistry.get(eventId);
  if (existing && existing.timeoutId) {
    clearTimeout(existing.timeoutId);
  }
  globalEventRegistry.delete(eventId);
}

export function cleanupGlobalEvents() {
  globalEventRegistry.forEach((reg, eventId) => {
    if (reg.timeoutId) {
      clearTimeout(reg.timeoutId);
    }
  });
  globalEventRegistry.clear();
}

// Cleanup old localStorage entries to prevent accumulation
export function cleanupOldLocalStorageEntries() {
  try {
    const keys = Object.keys(localStorage);
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    
    keys.forEach(key => {
      if (key.startsWith('notified_') || key.startsWith('toast_shown_') || key.startsWith('chat_processed_')) {
        try {
          // If the key has a timestamp, check if it's old
          const value = localStorage.getItem(key);
          if (value && /^\d+$/.test(value)) {
            const timestamp = parseInt(value);
            if (now - timestamp > maxAge) {
              localStorage.removeItem(key);
            }
          }
        } catch (e) {
          // Remove invalid entries
          localStorage.removeItem(key);
        }
      }
    });
  } catch (e) {
    console.warn('Failed to cleanup localStorage:', e);
  }
}