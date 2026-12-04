import { APP_ROUTES } from '@learnova/constants';
import { Button } from '@learnova/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Mail, MessageSquare, Phone } from 'lucide-react';
import { SiteFooter } from '@/components/marketing/site-footer';
import { SiteHeader } from '@/components/marketing/site-header';
import { ctaButtonClass } from '@/lib/cta';
import { siteContainer } from '@/lib/layout';
import { Link } from '@/lib/i18n/routing';
import { isSaasModeEnabled } from '@/lib/saas';
import { MANYA_SHUKLA_WHATSAPP_URL } from '@/lib/manya-shukla-whatsapp';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function ContactPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('marketing.contact');
  const campusPortal = !isSaasModeEnabled();

  const cards = [
    {
      icon: Mail,
      title: t('emailTitle'),
      body: t('emailBody'),
      href: 'mailto:shuklamanya99@gmail.com',
      external: true,
    },
    {
      icon: Phone,
      title: t('whatsappTitle'),
      body: t('whatsappBody'),
      href: MANYA_SHUKLA_WHATSAPP_URL,
      external: true,
    },
    {
      icon: MessageSquare,
      title: t('onboardingTitle'),
      body: t('onboardingBody'),
      href: APP_ROUTES.LOGIN,
      external: false,
    },
  ] as const;

  return (
    <>
      <SiteHeader campusPortal={campusPortal} />
      <main className="font-body w-full">
        <section className="border-border relative overflow-hidden border-b">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_-5%,_hsl(var(--primary)/0.14),_transparent_55%)]"
          />
          <div className={siteContainer('relative pb-16 pt-20 text-center sm:pb-20 sm:pt-24')}>
            <p className="font-display text-primary text-sm font-semibold uppercase tracking-[0.14em]">
              {t('eyebrow')}
            </p>
            <h1 className="font-display mt-3 text-3xl font-bold tracking-tight sm:text-5xl">
              {t('title')}
            </h1>
            <p className="text-muted-foreground mx-auto mt-4 max-w-2xl text-base sm:text-lg">
              {t('subtitle')}
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg" className={ctaButtonClass}>
                <Link href={APP_ROUTES.LOGIN}>{t('cta')}</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-20">
          <div className={siteContainer()}>
            <div className="mx-auto grid max-w-4xl gap-4 sm:grid-cols-3">
              {cards.map(({ icon: Icon, title, body, href, external }) =>
                external ? (
                  <a
                    key={title}
                    href={href}
                    className="card-interactive border-border bg-card shadow-soft-sm block rounded-2xl border p-6"
                  >
                    <span className="bg-primary/10 text-primary inline-flex size-10 items-center justify-center rounded-xl">
                      <Icon className="size-5" />
                    </span>
                    <h2 className="font-display text-foreground mt-4 text-lg font-semibold">
                      {title}
                    </h2>
                    <p className="text-muted-foreground mt-1 text-sm">{body}</p>
                  </a>
                ) : (
                  <Link
                    key={title}
                    href={href}
                    className="card-interactive border-border bg-card shadow-soft-sm block rounded-2xl border p-6"
                  >
                    <span className="bg-primary/10 text-primary inline-flex size-10 items-center justify-center rounded-xl">
                      <Icon className="size-5" />
                    </span>
                    <h2 className="font-display text-foreground mt-4 text-lg font-semibold">
                      {title}
                    </h2>
                    <p className="text-muted-foreground mt-1 text-sm">{body}</p>
                  </Link>
                ),
              )}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter campusPortal={campusPortal} />
    </>
  );
}
