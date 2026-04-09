import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

interface DashboardSectionHeaderProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  className?: string;
  gradient?: 'divine' | 'sacred';
}

export function DashboardSectionHeader({
  icon,
  title,
  description,
  className = '',
  gradient = 'divine',
}: DashboardSectionHeaderProps) {
  const gradientClass = gradient === 'divine' ? 'bg-gradient-divine' : 'bg-gradient-sacred';

  return (
    <Card className={`border-primary/20 ${gradientClass} py-0 ${className}`}>
      <CardHeader className="py-2 px-6">
        <div className="flex items-center gap-2">
          {icon}
          <CardTitle className="text-lg">{title}</CardTitle>
        </div>
        {description && (
          <CardDescription className="text-sm mt-0.5">{description}</CardDescription>
        )}
      </CardHeader>
    </Card>
  );
}