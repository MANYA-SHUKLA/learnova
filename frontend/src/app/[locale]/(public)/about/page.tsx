import { Button } from '@learnova/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { BookOpen, Brain, Code2, LineChart, ShieldCheck, Sparkles } from 'lucide-react';
import { SiteFooter } from '@/components/marketing/site-footer';
import { SiteHeader } from '@/components/marketing/site-header';
import { siteContainer } from '@/lib/layout';
import { ctaButtonClass, ctaOutlineClass } from '@/lib/cta';
import { Link } from '@/lib/i18n/routing';
import { isSaasModeEnabled } from '@/lib/saas';

interface AboutPageProps {
  params: Promise<{ locale: string }>;
}

const PILLARS = [
  {
    icon: BookOpen,
    titleKey: 'pillar1Title',
    bodyKey: 'pillar1Body',
  },
  {
    icon: Code2,
    titleKey: 'pillar2Title',
    bodyKey: 'pillar2Body',
  },
  {
    icon: Brain,
    titleKey: 'pillar3Title',
    bodyKey: 'pillar3Body',
  },
  {
    icon: LineChart,
    titleKey: 'pillar4Title',
    bodyKey: 'pillar4Body',
  },
  {
    icon: ShieldCheck,
    titleKey: 'pillar5Title',
    bodyKey: 'pillar5Body',
  },
  {
    icon: Sparkles,
    titleKey: 'pillar6Title',
    bodyKey: 'pillar6Body',
  },
] as const;

export default async function AboutPage({ params }: AboutPageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('marketing.about');
  const campusPortal = !isSaasModeEnabled();

  return (
    <>
      <SiteHeader campusPortal={campusPortal} />
      <main className="font-body w-full">
        <section className="relative w-full overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_-5%,_hsl(var(--primary)/0.16),_transparent_55%),radial-gradient(ellipse_40%_30%_at_85%_15%,_hsl(var(--accent)/0.12),_transparent_50%)]"
          />
          <div className={siteContainer('relative pb-20 pt-20 text-center sm:pb-24 sm:pt-28')}>
            <p className="font-display text-primary text-5xl font-bold tracking-tight sm:text-6xl lg:text-7xl">
              {t('brand')}
            </p>
            <h1 className="font-display text-foreground mt-6 text-3xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              {t('title')}
            </h1>
            <p className="text-muted-foreground mx-auto mt-6 max-w-3xl text-base leading-relaxed sm:text-lg lg:text-xl">
              {t('subtitle')}
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              <Button asChild size="lg" className={ctaButtonClass}>
                <Link href="/login">{t('loginCta')}</Link>
              </Button>
              <Button asChild variant="outline" size="lg" className={ctaOutlineClass}>
                <Link href="/features">{t('exploreCta')}</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="border-border bg-muted/30 w-full border-t py-20 sm:py-24">
          <div className={siteContainer()}>
            <div className="mx-auto w-full max-w-3xl text-center">
              <h2 className="font-display text-foreground text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                {t('believeTitle')}
              </h2>
              <p className="text-muted-foreground mt-4 text-base sm:text-lg lg:text-xl">
                {t('believeSubtitle')}
              </p>
            </div>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:gap-5">
              {PILLARS.map(({ icon: Icon, titleKey, bodyKey }) => (
                <div
                  key={titleKey}
                  className="card-interactive border-border bg-card shadow-soft-sm rounded-2xl border p-6 sm:p-7"
                >
                  <span className="bg-primary/10 text-primary inline-flex size-11 items-center justify-center rounded-xl">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="font-display text-foreground mt-5 text-lg font-semibold">
                    {t(titleKey)}
                  </h3>
                  <p className="text-muted-foreground mt-2 text-sm leading-relaxed sm:text-base">
                    {t(bodyKey)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="w-full py-20 sm:py-24">
          <div className={siteContainer('text-center')}>
            <h2 className="font-display text-foreground mx-auto max-w-4xl text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
              {t('finalTitle')}
            </h2>
            <p className="text-muted-foreground mx-auto mt-5 max-w-3xl text-base leading-relaxed sm:text-lg lg:text-xl">
              {t('finalDescription')}
            </p>
            <div className="mt-10">
              <Button asChild size="lg" className={ctaButtonClass}>
                <Link href="/login">{t('finalCta')}</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter campusPortal={campusPortal} />
    </>
  );
}
