import React from 'react';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

interface ViewHeaderProps {
  title: string;
  showBackButton?: boolean;
  onBack?: () => void;
  actions?: React.ReactNode;
  className?: string;
  backPosition?: 'left' | 'right'; // 'left' (default) or 'right'
  backButtonLabel?: string; // Custom back button label
}

export function ViewHeader({
  title,
  showBackButton = true,
  onBack,
  actions,
  className = '',
  backPosition = 'left',
  backButtonLabel = 'Back',
}: ViewHeaderProps) {
  const backButton = showBackButton && onBack && (
    <Button variant="outline" onClick={onBack}>
      <ArrowLeft className="h-4 w-4 mr-2" />
      {backButtonLabel}
    </Button>
  );

  // Back button on the left (default)
  if (backPosition === 'left') {
    return (
      <div className={`flex items-center justify-between ${className}`}>
        <div className="flex items-center gap-4">
          {backButton}
          <h2 className="text-2xl font-bold">{title}</h2>
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    );
  }

  // Back button on the right
  return (
    <div className={`flex items-center justify-between ${className}`}>
      <h2 className="text-2xl font-bold">{title}</h2>
      <div className="flex items-center gap-2">
        {actions && <div className="flex items-center gap-2">{actions}</div>}
        {backButton}
      </div>
    </div>
  );
}