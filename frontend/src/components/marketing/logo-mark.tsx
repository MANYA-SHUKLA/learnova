import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'bg-primary font-display text-primary-foreground shadow-soft-sm inline-flex size-8 items-center justify-center rounded-lg text-[11px] font-bold tracking-tight',
        className,
      )}
      aria-hidden
    >
      MS
    </span>
  );
}
