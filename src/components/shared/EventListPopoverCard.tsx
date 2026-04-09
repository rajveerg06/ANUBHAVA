import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export interface EventListItem {
  id: string;
  title: string;
  start_datetime: string;
  [key: string]: unknown;
}

interface EventListPopoverCardProps {
  title: string;
  icon: React.ReactNode;
  count: number;
  subtitle: string;
  popoverTitle: string;
  emptyMessage: string;
  events: EventListItem[];
  popoverAlign?: 'start' | 'center' | 'end';
  renderAction?: (event: EventListItem, close: () => void) => React.ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  showYear?: boolean;
}

export function EventListPopoverCard({
  title,
  icon,
  count,
  subtitle,
  popoverTitle,
  emptyMessage,
  events,
  popoverAlign = 'center',
  renderAction,
  open,
  onOpenChange,
  showYear = false,
}: EventListPopoverCardProps) {
  const close = () => onOpenChange(false);

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Card className="cursor-pointer hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{title}</CardTitle>
            {icon}
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary hover:underline cursor-pointer">{count}</div>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </CardContent>
        </Card>
      </PopoverTrigger>
      <PopoverContent side="bottom" align={popoverAlign} className="w-80">
        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
          <h4 className="font-semibold text-sm">{popoverTitle}</h4>
          {events.length > 0 ? (
            <div className="space-y-2">
              {events.map((event) => (
                <div key={event.id} className="flex items-center justify-between p-2 rounded text-xs bg-muted/50 border">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{event.title}</p>
                    <p className="text-muted-foreground">
                      {new Date(event.start_datetime).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                        ...(showYear ? { year: 'numeric' } : {}),
                      })}{' '}
                      •{' '}
                      {new Date(event.start_datetime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  {renderAction?.(event, close)}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground py-2">{emptyMessage}</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
