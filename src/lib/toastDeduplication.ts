/**
 * Toast deduplication utility to prevent duplicate notifications
 */

interface ToastRecord {
  message: string;
  timestamp: number;
}

class ToastDeduplicator {
  private recentToasts: Map<string, ToastRecord> = new Map();
  private readonly DEDUPE_WINDOW_MS = 3000; // 3 seconds

  /**
   * Check if a toast with this message should be shown
   * Returns true if the toast is unique or enough time has passed
   */
  shouldShow(message: string): boolean {
    const now = Date.now();
    const existing = this.recentToasts.get(message);

    if (!existing) {
      this.recentToasts.set(message, { message, timestamp: now });
      this.cleanup();
      return true;
    }

    if (now - existing.timestamp > this.DEDUPE_WINDOW_MS) {
      this.recentToasts.set(message, { message, timestamp: now });
      return true;
    }

    return false;
  }

  /**
   * Clean up old entries to prevent memory leaks
   */
  private cleanup() {
    const now = Date.now();
    const keysToDelete: string[] = [];

    this.recentToasts.forEach((record, key) => {
      if (now - record.timestamp > this.DEDUPE_WINDOW_MS) {
        keysToDelete.push(key);
      }
    });

    keysToDelete.forEach(key => this.recentToasts.delete(key));
  }

  /**
   * Clear all tracked toasts
   */
  clear() {
    this.recentToasts.clear();
  }
}

export const toastDeduplicator = new ToastDeduplicator();
