import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Button } from '@learnova/ui';
import { SiteFooter } from '@/components/marketing/site-footer';
import { SiteHeader } from '@/components/marketing/site-header';
import { siteContainer } from '@/lib/layout';
import { Link } from '@/lib/i18n/routing';
import { campusLoginPath, isReservedCampusSlug } from '@/lib/campus-slugs';
import { fetchPublicPortal } from '@/lib/campus-portal';

const MODULES = [
  'Academic structure (programs, sections, batches)',
  'Faculty and student records',
  'Courses, enrollments, and timetables',
  'Assignments, quizzes, and examinations',
  'Gradebook, certificates, and reports',
  'Notifications and institution settings',
];

interface GuidePageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export default async function CampusGuideBySlugPage({ params }: GuidePageProps) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  if (isReservedCampusSlug(slug)) notFound();

  const portal = await fetchPublicPortal(slug);
  if (!portal) notFound();

  return (
    <>
      <SiteHeader campusPortal campusSlug={portal.slug} campusName={portal.name} />
      <main className={siteContainer('py-16')}>
        <p className="text-primary text-sm font-semibold uppercase tracking-wide">
          Campus admin guide
        </p>
        <h1 className="font-display mt-2 text-3xl font-bold">{portal.name}</h1>
        <p className="text-muted-foreground mt-4 max-w-2xl">
          After you receive admin credentials, sign in to configure branding, portal copy, and
          invite faculty and students.
        </p>
        <ul className="text-muted-foreground mt-8 list-disc space-y-2 pl-5 text-sm">
          {MODULES.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild>
            <Link href={campusLoginPath(portal.slug)}>Admin sign in</Link>
          </Button>
        </div>
      </main>
      <SiteFooter
        campusPortal
        campusName={portal.name}
        campusSlug={portal.slug}
        campusTagline={
          portal.portalSettings?.officialCredit ??
          portal.portalSettings?.portalSubtitle ??
          undefined
        }
        supportEmail={portal.portalSettings?.supportEmail}
      />
    </>
  );
}
