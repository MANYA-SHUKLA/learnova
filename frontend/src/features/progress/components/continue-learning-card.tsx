'use client';

import { APP_ROUTES } from '@learnova/constants';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@learnova/ui';
import { ArrowRight, Clock3, PlayCircle } from 'lucide-react';
import { Link } from '@/lib/i18n/routing';
import { formatMinutes, formatPercent } from '../lib/labels';

export interface ContinueLearningItem {
  courseId: string;
  courseTitle: string;
  progressPercentage: number;
  currentModuleId: string | null;
  currentLessonId: string | null;
  estimatedRemainingMinutes: number;
}

interface ContinueLearningCardProps {
  items: ContinueLearningItem[];
  title?: string;
  description?: string;
  emptyLabel?: string;
  resumeLabel?: string;
}

export function ContinueLearningCard({
  items,
  title = 'Continue learning',
  description = 'Pick up where you left off.',
  emptyLabel = 'No courses in progress yet.',
  resumeLabel = 'Resume',
}: ContinueLearningCardProps) {
  return (
    <Card className="border-border/80 rounded-2xl">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 ? (
          <p className="text-muted-foreground text-sm">{emptyLabel}</p>
        ) : (
          items.map((item) => {
            const href = APP_ROUTES.STUDENT_PROGRESS_COURSE.replace(':id', item.courseId);
            return (
              <div
                key={item.courseId}
                className="border-border/70 bg-muted/20 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-medium">{item.courseTitle}</p>
                    <Badge variant="secondary">{formatPercent(item.progressPercentage)}</Badge>
                  </div>
                  <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-xs">
                    <span className="inline-flex items-center gap-1">
                      <Clock3 className="size-3.5" />
                      {formatMinutes(item.estimatedRemainingMinutes)} remaining
                    </span>
                    <div className="bg-muted h-1.5 w-28 overflow-hidden rounded-full">
                      <div
                        className="bg-primary h-full rounded-full transition-all"
                        style={{ width: `${Math.min(100, Math.max(0, item.progressPercentage))}%` }}
                      />
                    </div>
                  </div>
                </div>
                <Button asChild size="sm" className="shrink-0">
                  <Link href={href}>
                    <PlayCircle className="size-4" />
                    {resumeLabel}
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
