import { useState } from 'react';

export function useDashboardView<T extends Record<string, string>>(viewConstants: T) {
  const defaultView = Object.values(viewConstants)[0] as T[keyof T];
  const [currentView, setCurrentView] = useState<T[keyof T]>(defaultView);

  const goToView = (view: T[keyof T]) => {
    setCurrentView(view);
  };

  const goToDefault = () => {
    setCurrentView(defaultView);
  };

  return {
    currentView,
    goToView,
    goToDefault,
  };
}