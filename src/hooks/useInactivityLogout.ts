import { useEffect, useRef } from 'react';
import { useAuth } from '@/components/auth/AuthContext';

const INACTIVITY_TIMEOUT = 15 * 60 * 1000; // 15 minutes in milliseconds

export function useInactivityLogout() {
  const { user, signOut } = useAuth();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const resetInactivityTimer = () => {
    // Clear the existing timer
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Only set timer if user is logged in
    if (user) {
      timeoutRef.current = setTimeout(async () => {
        console.log('⏰ User inactive for 15 minutes. Logging out...');
        await signOut();
      }, INACTIVITY_TIMEOUT);
    }
  };

  useEffect(() => {
    // Only set up listeners if user is logged in
    if (!user) return;

    // List of user activity events to track
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'click'];

    const handleActivity = () => {
      console.log('👤 User activity detected');
      resetInactivityTimer();
    };

    // Set initial timer
    resetInactivityTimer();

    // Add event listeners
    events.forEach((event) => {
      window.addEventListener(event, handleActivity);
    });

    // Cleanup function
    return () => {
      // Remove event listeners
      events.forEach((event) => {
        window.removeEventListener(event, handleActivity);
      });

      // Clear timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [user, signOut]);
}
