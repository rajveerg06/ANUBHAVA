import React from 'react';

interface DashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
  sidebar?: React.ReactNode;
  header?: React.ReactNode;
  className?: string;
}

export function DashboardLayout({
  children,
  title,
  description,
  sidebar,
  header,
  className = '',
}: DashboardLayoutProps) {
  return (
    <div className={`space-y-6 ${className}`}>
      {header && <div>{header}</div>}

      <div className="flex gap-6">
        <div className="flex-1">{children}</div>
        {sidebar && <aside className="w-64">{sidebar}</aside>}
      </div>
    </div>
  );
}