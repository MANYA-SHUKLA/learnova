import type { LucideIcon } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'border-border/80 bg-muted/20 flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center',
        className,
      )}
    >
      {Icon ? (
        <div className="bg-primary/10 text-primary shadow-soft-sm mb-5 flex size-16 items-center justify-center rounded-2xl">
          <Icon className="size-8" aria-hidden />
        </div>
      ) : null}
      <h3 className="text-section-title text-foreground">{title}</h3>
      <p className="text-body text-muted-foreground mt-2 max-w-md">{description}</p>
      {action || secondaryAction ? (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}
