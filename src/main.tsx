import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import '@livekit/components-styles'
import { cleanupOldLocalStorageEntries } from './lib/globalEventRegistry'

// Suppress Unleash feature toggle fetch errors (non-critical)
const originalFetch = window.fetch;
window.fetch = function(...args) {
  return originalFetch.apply(window, args).catch((error) => {
    // Suppress Unleash connection errors
    if (args[0] && typeof args[0] === 'string' && args[0].includes('unleash')) {
      console.debug('[Unleash] Feature toggle fetch failed (non-critical):', error.message);
      return new Response(JSON.stringify({ version: 1, features: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    throw error;
  });
};

// Store interval IDs for cleanup
let charLimitIntervalId: NodeJS.Timeout | null = null;
const processedInputs = new Set<HTMLInputElement>();

// Enforce 200 character limit on chat input
const setupCharacterLimit = () => {
  const chatInput = document.querySelector('.lk-chat-form-input') as HTMLInputElement;
  if (chatInput && !processedInputs.has(chatInput)) {
    const MAX_LENGTH = 200;
    processedInputs.add(chatInput);
    
    const handleInput = (e: Event) => {
      const target = e.target as HTMLInputElement;
      if (target.value.length > MAX_LENGTH) {
        target.value = target.value.slice(0, MAX_LENGTH);
      }
    };
    
    const handlePaste = (e: Event) => {
      setTimeout(() => {
        const target = e.target as HTMLInputElement;
        if (target.value.length > MAX_LENGTH) {
          target.value = target.value.slice(0, MAX_LENGTH);
        }
      }, 0);
    };
    
    chatInput.addEventListener('input', handleInput);
    chatInput.addEventListener('paste', handlePaste);
  }
};

// Check for chat input periodically
const monitorCharacterLimit = () => {
  if (charLimitIntervalId) clearInterval(charLimitIntervalId);
  charLimitIntervalId = setInterval(setupCharacterLimit, 1000);
};

// Extract timestamp from title attribute and display it
const ensureTimestampsVisible = () => {
  // This function has been moved to ChatPanel.tsx to avoid duplication
  // Keeping the function for backwards compatibility but making it a no-op
  return;
};

// Monitor timestamps periodically
const monitorTimestamps = () => {
  // Timestamp monitoring moved to ChatPanel.tsx to avoid duplication
  return;
};

// Initialize on load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    setupCharacterLimit();
    monitorCharacterLimit();
  });
} else {
  setupCharacterLimit();
  monitorCharacterLimit();
}

// Global cleanup function to clear intervals when session ends
window.cleanupSessionIntervals = () => {
  if (charLimitIntervalId) {
    clearInterval(charLimitIntervalId);
    charLimitIntervalId = null;
  }
  processedInputs.clear();
};

// Cleanup function declaration for window
declare global {
  interface Window {
    cleanupSessionIntervals?: () => void;
  }
}

// Cleanup old localStorage entries on app start
cleanupOldLocalStorageEntries();

createRoot(document.getElementById("root")!).render(<App />);

