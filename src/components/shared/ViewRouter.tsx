import React from 'react';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

interface ViewRouterProps<T extends Record<string, React.ReactNode>> {
  views: T;
  currentView: keyof T;
  onViewChange: (view: keyof T) => void;
  defaultView: keyof T;
  showBackButton?: boolean;
  className?: string;
}

export function ViewRouter<T extends Record<string, React.ReactNode>>({
  views,
  currentView,
  onViewChange,
  defaultView,
  showBackButton = false,
  className = '',
}: ViewRouterProps<T>) {
  const handleBack = () => onViewChange(defaultView);

  return (
    <div className={`space-y-6 ${className}`}>
      {views[currentView]}
    </div>
  );
}