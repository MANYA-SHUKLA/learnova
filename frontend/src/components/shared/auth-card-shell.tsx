'use client';

/**
 * Shared auth card shell — centered spring entrance, ambient orb,
 * and shared Card hover (lift, accent, shine via card-interactive).
 */

import { Card, CardDescription, CardHeader, CardTitle } from '@learnova/ui';
import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { CompanyLogo } from '@/components/layout/company-logo';
import { cn } from '@/lib/utils';

export function AuthCardShell({
  icon: Icon,
  title,
  description,
  children,
  maxWidthClass = 'max-w-md',
  className,
  brand = 'icon',
  brandNode,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  /** Typically a <form> with CardContent + CardFooter */
  children: ReactNode;
  maxWidthClass?: string;
  className?: string;
  /** Company mark on auth pages; icon for in-app password flows; custom for tenant branding */
  brand?: 'company' | 'icon' | 'custom';
  /** Rendered in the header when brand is custom (e.g. institution logo on campus login) */
  brandNode?: ReactNode;
}) {
  return (
    <div
      className={cn(
        'mx-auto flex min-h-[calc(100svh-9rem)] w-full items-center justify-center py-8',
        maxWidthClass,
      )}
    >
      <motion.div
        className="relative w-full"
        initial={{ opacity: 0, y: 28, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      >
        <motion.div
          aria-hidden
          className="bg-primary/15 pointer-events-none absolute -inset-x-10 -top-16 -z-10 h-40 rounded-full blur-3xl"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.15, duration: 0.7 }}
        />

        <motion.div className="group relative">
          <Card
            interactive
            className={cn(
              'border-border/80 bg-card/95 shadow-soft-lg relative w-full rounded-2xl backdrop-blur-sm',
              className,
            )}
          >
            <CardHeader className="space-y-4 pb-2 pt-8 text-center">
              <motion.div
                className={cn(
                  'mx-auto flex items-center justify-center transition-transform duration-300 group-hover:scale-110',
                  brand === 'company'
                    ? 'bg-primary/5 rounded-2xl p-3'
                    : 'bg-primary/10 text-primary size-14 rounded-2xl',
                )}
                whileHover={
                  brand === 'company'
                    ? { scale: 1.08 }
                    : { rotate: [-2, 2, 0], scale: 1.08 }
                }
                transition={
                  brand === 'company'
                    ? { type: 'spring', stiffness: 400, damping: 14 }
                    : {
                        rotate: { duration: 0.4, ease: 'easeInOut' },
                        scale: { type: 'spring', stiffness: 400, damping: 14 },
                      }
                }
              >
                {brand === 'company' ? (
                  <CompanyLogo href={undefined} size="lg" showName={false} />
                ) : brand === 'custom' && brandNode ? (
                  brandNode
                ) : (
                  <Icon className="size-6" strokeWidth={1.75} />
                )}
              </motion.div>
              <div className="space-y-1.5">
                <CardTitle className="font-display text-2xl tracking-tight">{title}</CardTitle>
                {description ? (
                  <CardDescription className="mx-auto max-w-sm text-sm leading-relaxed">
                    {description}
                  </CardDescription>
                ) : null}
              </div>
            </CardHeader>

            {children}
          </Card>
        </motion.div>
      </motion.div>
    </div>
  );
}

export function AuthAlert({
  variant,
  children,
}: {
  variant: 'error' | 'success';
  children: ReactNode;
}) {
  return (
    <motion.p
      role={variant === 'error' ? 'alert' : 'status'}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'rounded-xl border px-3 py-2 text-sm',
        variant === 'error'
          ? 'border-danger/30 bg-danger/10 text-danger'
          : 'border-success/30 bg-success/10 text-success',
      )}
    >
      {children}
    </motion.p>
  );
}

export function AuthButtonMotion({
  pending,
  children,
}: {
  pending?: boolean;
  children: ReactNode;
}) {
  return (
    <motion.div
      className="w-full"
      whileHover={{ scale: pending ? 1 : 1.015 }}
      whileTap={{ scale: pending ? 1 : 0.985 }}
    >
      {children}
    </motion.div>
  );
}

export const authContentClassName = 'space-y-4 px-6 pb-2 pt-4 text-left sm:px-8';
export const authFooterClassName = 'flex flex-col gap-4 px-6 pb-8 pt-2 sm:px-8';
export const authInputClassName =
  'h-11 rounded-xl border-border/80 transition-[border-color,background-color] duration-200 hover:border-primary/40 focus-visible:border-primary';
export const authPrimaryButtonClassName =
  'h-11 w-full rounded-xl text-sm font-semibold transition-shadow duration-300 hover:shadow-soft-md';
