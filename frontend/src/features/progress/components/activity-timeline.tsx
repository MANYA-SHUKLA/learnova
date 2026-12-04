'use client';

import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from '@learnova/ui';
import { Activity } from 'lucide-react';
import type { LearningActivity } from '../types';
import { formatActivityType } from '../lib/labels';

interface ActivityTimelineProps {
  items: LearningActivity[];
  loading?: boolean;
  title?: string;
  description?: string;
  emptyLabel?: string;
}

function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ActivityTimeline({
  items,
  loading = false,
  title = 'Recent activity',
  description = 'Your latest learning events.',
  emptyLabel = 'No activity yet.',
}: ActivityTimelineProps) {
  return (
    <Card className="border-border/80 rounded-2xl">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="text-muted-foreground text-sm">{emptyLabel}</p>
        ) : (
          <ol className="border-border/70 relative space-y-0 border-l pl-4">
            {items.map((item) => (
              <li key={item.id} className="relative pb-4 last:pb-0">
                <span className="border-border bg-background absolute -left-[1.3rem] top-1.5 flex size-5 items-center justify-center rounded-full border">
                  <Activity className="text-primary size-3" />
                </span>
                <div className="border-border/60 bg-muted/15 rounded-xl border px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{formatActivityType(item.type)}</p>
                    {item.durationSeconds > 0 ? (
                      <Badge variant="outline" className="text-[10px]">
                        {Math.round(item.durationSeconds / 60)}m
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {formatWhen(item.occurredAt)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
