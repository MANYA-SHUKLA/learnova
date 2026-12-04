'use client';

import { Heart } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ManyaShuklaWhatsAppLink } from '@/components/shared/manya-shukla-whatsapp-link';
import { siteGutter } from '@/lib/layout';
import { cn } from '@/lib/utils';

interface MadeWithLoveFooterProps {
  className?: string;
}

export function MadeWithLoveFooter({ className }: MadeWithLoveFooterProps) {
  const t = useTranslations('common.madeWithLove');

  return (
    <footer
      className={cn(
        'border-border bg-muted/30 mt-auto w-full shrink-0 border-t py-4 text-center print:hidden',
        siteGutter,
        className,
      )}
    >
      <p className="text-muted-foreground inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-xs sm:text-sm">
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          {t('madeWith')}
          <Heart className="fill-danger text-danger size-3.5 shrink-0" aria-hidden />
        </span>
        <span className="text-center">
          {t('by')} <ManyaShuklaWhatsAppLink className="text-foreground font-medium" />
          {' · '}
          {t('project')}
        </span>
      </p>
    </footer>
  );
}
