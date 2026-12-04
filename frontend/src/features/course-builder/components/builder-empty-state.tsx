/**
 * Empty state when no module/lesson is selected
 */

import { Button } from '@learnova/ui';
import { FolderPlus, Plus } from 'lucide-react';

interface BuilderEmptyStateProps {
  type: 'no-modules' | 'no-lesson-selected';
  onCreateModule?: () => void;
}

export function BuilderEmptyState({ type, onCreateModule }: BuilderEmptyStateProps) {
  if (type === 'no-modules') {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="max-w-sm text-center">
          <FolderPlus className="text-muted-foreground/60 mx-auto size-12" />
          <h3 className="font-display mt-4 text-lg font-semibold">No modules yet</h3>
          <p className="text-muted-foreground mt-2 text-sm">
            Create your first module to organize course lessons.
          </p>
          {onCreateModule ? (
            <Button onClick={onCreateModule} className="mt-4">
              <Plus className="size-4" />
              Create Module
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="max-w-sm text-center">
        <h3 className="font-display text-muted-foreground text-lg font-semibold">
          Select a lesson
        </h3>
        <p className="text-muted-foreground mt-2 text-sm">
          Choose a lesson from the sidebar to edit its content and settings.
        </p>
      </div>
    </div>
  );
}
