'use client';

import { StatusBadge } from '@learnova/ui';
import type { GradebookEntry } from '@learnova/types';
import { cn } from '@/lib/utils';
import { formatActivityKind, formatMarks, formatPercentage } from '@/features/gradebook';

interface GradebookSpreadsheetProps {
  rows: GradebookEntry[];
  loading?: boolean;
  frozenLabel?: string;
}

export function GradebookSpreadsheet({
  rows,
  loading,
  frozenLabel = 'Activity',
}: GradebookSpreadsheetProps) {
  if (loading) {
    return (
      <div className="border-border/80 bg-card shadow-soft-sm overflow-hidden rounded-xl border">
        <div className="bg-muted/40 h-48 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="border-border/80 bg-card shadow-soft-sm overflow-hidden rounded-xl border">
      <div className="max-h-[min(70vh,32rem)] overflow-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead className="bg-muted/80 sticky top-0 z-20 backdrop-blur-sm">
            <tr className="border-border/80 border-b">
              <th
                scope="col"
                className="border-border/80 bg-muted/95 text-label text-muted-foreground sticky left-0 z-30 min-w-[14rem] border-r px-4 py-3 text-left font-medium"
              >
                {frozenLabel}
              </th>
              <th
                scope="col"
                className="text-label text-muted-foreground px-4 py-3 text-left font-medium"
              >
                Type
              </th>
              <th
                scope="col"
                className="text-label text-muted-foreground px-4 py-3 text-left font-medium"
              >
                Marks
              </th>
              <th
                scope="col"
                className="text-label text-muted-foreground px-4 py-3 text-left font-medium"
              >
                Score
              </th>
              <th
                scope="col"
                className="text-label text-muted-foreground px-4 py-3 text-left font-medium"
              >
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((entry, index) => (
              <tr
                key={entry.id}
                className={cn(
                  'border-border/60 hover:bg-muted/30 border-b transition-colors',
                  index % 2 === 1 && 'bg-muted/10',
                )}
              >
                <th
                  scope="row"
                  className="border-border/80 bg-card text-foreground sticky left-0 z-10 border-r px-4 py-3 text-left font-medium"
                >
                  {entry.activityTitle}
                </th>
                <td className="text-caption px-4 py-3">{formatActivityKind(entry.activityKind)}</td>
                <td className="px-4 py-3 tabular-nums">
                  {formatMarks(entry.marksObtained, entry.totalMarks)}
                </td>
                <td className="px-4 py-3 tabular-nums">{formatPercentage(entry.percentage)}</td>
                <td className="px-4 py-3">
                  <StatusBadge
                    status={
                      entry.passed == null ? entry.status : entry.passed ? 'completed' : 'rejected'
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
