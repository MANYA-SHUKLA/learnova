'use client';

import { APP_ROUTES } from '@learnova/constants';
import { STUDENT_MY_TEAM } from '@/features/project';
import { Separator } from '@learnova/ui';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  Bookmark,
  Building2,
  CalendarDays,
  CalendarClock,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  LayoutDashboard,
  Layers3,
  Settings,
  Shield,
  UsersRound,
  BookOpen,
  Network,
  CalendarRange,
  Grid3X3,
  NotebookPen,
  Users,
  UserRound,
  ClipboardList,
  ClipboardCheck,
  Code2,
  FolderKanban,
  FileText,
  Heart,
  HeartPulse,
  ListChecks,
  Library,
  ShieldCheck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { Link, usePathname } from '@/lib/i18n/routing';
import { PERMISSIONS } from '@learnova/constants';
import { useAuth } from '@/providers/auth-provider';
import { can } from '@/lib/auth/permissions';
import { useUIStore } from '@/stores/ui-store';
import { dashboardPathForRole } from '@/lib/auth/redirects';
import { cn } from '@/lib/utils';
import { useOrgLabels } from '@/features/institution';
import { buildStudentAcademicSummary, useMyStudentProfile } from '@/features/student';
import { Logo } from './logo';

const SESSIONS_ROUTE = '/sessions';

type SidebarGroupId =
  'institution' | 'academics' | 'peopleAndLearning' | 'system' | 'facultyHome' | 'studentHome';
type SidebarItemId =
  | 'dashboard'
  | 'institution'
  | 'departments'
  | 'branches'
  | 'academicYears'
  | 'semesters'
  | 'settings'
  | 'sections'
  | 'batches'
  | 'calendar'
  | 'timetable'
  | 'faculty'
  | 'students'
  | 'courses'
  | 'enrollments'
  | 'progress'
  | 'assignments'
  | 'practiceLabs'
  | 'projects'
  | 'quizzes'
  | 'questionBank'
  | 'quizResults'
  | 'examinations'
  | 'gradebook'
  | 'gradebookPolicies'
  | 'gradebookModeration'
  | 'academicStanding'
  | 'transcriptRequests'
  | 'reports'
  | 'certificates'
  | 'transcript'
  | 'semesterGrades'
  | 'proctoring'
  | 'myTeam'
  | 'bookmarks'
  | 'notes'
  | 'activity'
  | 'sessions'
  | 'profile'
  | 'liora'
  | 'care';

interface NavItem {
  id: SidebarItemId;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  comingSoon?: boolean;
}

interface NavGroup {
  id: SidebarGroupId;
  items: NavItem[];
}

// Institution admin navigation
const NAV_GROUPS: NavGroup[] = [
  {
    id: 'institution',
    items: [
      {
        id: 'dashboard',
        href: APP_ROUTES.INSTITUTION_DASHBOARD,
        icon: LayoutDashboard,
        exact: true,
      },
      { id: 'institution', href: APP_ROUTES.INSTITUTION_PROFILE, icon: Building2, exact: true },
      { id: 'departments', href: APP_ROUTES.INSTITUTION_DEPARTMENTS, icon: Network },
      { id: 'branches', href: APP_ROUTES.INSTITUTION_PROGRAMS, icon: BookOpen },
      { id: 'academicYears', href: APP_ROUTES.INSTITUTION_ACADEMIC_YEARS, icon: CalendarRange },
      { id: 'semesters', href: APP_ROUTES.INSTITUTION_SEMESTERS, icon: Layers3 },
      { id: 'settings', href: APP_ROUTES.INSTITUTION_SETTINGS, icon: Settings },
    ],
  },
  {
    id: 'academics',
    items: [
      { id: 'sections', href: APP_ROUTES.INSTITUTION_SECTIONS, icon: Grid3X3 },
      { id: 'batches', href: APP_ROUTES.INSTITUTION_BATCHES, icon: UsersRound },
      { id: 'calendar', href: APP_ROUTES.INSTITUTION_CALENDAR, icon: CalendarDays },
      { id: 'timetable', href: APP_ROUTES.INSTITUTION_TIMETABLE, icon: CalendarClock },
    ],
  },
  {
    id: 'peopleAndLearning',
    items: [
      { id: 'faculty', href: APP_ROUTES.INSTITUTION_FACULTY, icon: UserRound },
      { id: 'students', href: APP_ROUTES.INSTITUTION_STUDENTS, icon: Users },
      { id: 'care', href: APP_ROUTES.INSTITUTION_CARE, icon: HeartPulse },
      { id: 'courses', href: APP_ROUTES.INSTITUTION_COURSES, icon: BookOpen },
      { id: 'enrollments', href: APP_ROUTES.INSTITUTION_ENROLLMENTS, icon: ClipboardList },
      { id: 'progress', href: APP_ROUTES.INSTITUTION_PROGRESS, icon: BarChart3 },
      { id: 'assignments', href: APP_ROUTES.INSTITUTION_ASSIGNMENTS, icon: ClipboardCheck },
      { id: 'practiceLabs', href: APP_ROUTES.INSTITUTION_PRACTICE_LABS, icon: Code2 },
      { id: 'projects', href: APP_ROUTES.INSTITUTION_PROJECTS, icon: FolderKanban },
      { id: 'quizzes', href: APP_ROUTES.INSTITUTION_QUIZZES, icon: ListChecks },
      { id: 'questionBank', href: APP_ROUTES.INSTITUTION_QUESTION_BANK, icon: Library },
      { id: 'examinations', href: APP_ROUTES.INSTITUTION_EXAMS, icon: ShieldCheck },
      { id: 'gradebook', href: APP_ROUTES.INSTITUTION_GRADEBOOK, icon: GraduationCap },
      { id: 'gradebookPolicies', href: APP_ROUTES.INSTITUTION_GRADEBOOK_POLICIES, icon: Settings },
      {
        id: 'gradebookModeration',
        href: APP_ROUTES.INSTITUTION_GRADEBOOK_MODERATION,
        icon: ShieldCheck,
      },
      { id: 'academicStanding', href: APP_ROUTES.INSTITUTION_ACADEMIC_STANDING, icon: BarChart3 },
      { id: 'reports', href: APP_ROUTES.INSTITUTION_REPORTS, icon: BarChart3 },
      { id: 'certificates', href: APP_ROUTES.INSTITUTION_CERTIFICATES, icon: Award },
    ],
  },
  {
    id: 'system',
    items: [{ id: 'sessions', href: SESSIONS_ROUTE, icon: Shield }],
  },
];

// Faculty navigation
const FACULTY_NAV_GROUPS: NavGroup[] = [
  {
    id: 'facultyHome',
    items: [
      { id: 'dashboard', href: APP_ROUTES.FACULTY_DASHBOARD, icon: LayoutDashboard, exact: true },
      { id: 'courses', href: APP_ROUTES.FACULTY_COURSES, icon: BookOpen },
      { id: 'timetable', href: APP_ROUTES.FACULTY_TIMETABLE, icon: CalendarClock },
      { id: 'students', href: APP_ROUTES.FACULTY_STUDENTS, icon: Users },
      { id: 'enrollments', href: APP_ROUTES.FACULTY_ENROLLMENTS, icon: ClipboardList },
      { id: 'progress', href: APP_ROUTES.FACULTY_PROGRESS, icon: BarChart3 },
      { id: 'assignments', href: APP_ROUTES.FACULTY_ASSIGNMENTS, icon: ClipboardCheck },
      { id: 'practiceLabs', href: APP_ROUTES.FACULTY_PRACTICE_LABS, icon: Code2 },
      { id: 'projects', href: APP_ROUTES.FACULTY_PROJECTS, icon: FolderKanban },
      { id: 'quizzes', href: APP_ROUTES.FACULTY_QUIZZES, icon: ListChecks },
      { id: 'questionBank', href: APP_ROUTES.FACULTY_QUESTION_BANK, icon: Library },
      { id: 'examinations', href: APP_ROUTES.FACULTY_EXAMS, icon: ShieldCheck },
      { id: 'gradebook', href: APP_ROUTES.FACULTY_GRADEBOOK, icon: GraduationCap },
      { id: 'transcriptRequests', href: APP_ROUTES.FACULTY_TRANSCRIPTS, icon: FileText },
      { id: 'reports', href: APP_ROUTES.FACULTY_REPORTS, icon: BarChart3 },
      { id: 'certificates', href: APP_ROUTES.FACULTY_CERTIFICATES, icon: Award },
      { id: 'proctoring', href: APP_ROUTES.FACULTY_EXAMS_LIVE, icon: Shield },
      { id: 'profile', href: APP_ROUTES.FACULTY_PROFILE, icon: UserRound },
    ],
  },
];

// Student navigation
const STUDENT_NAV_GROUPS: NavGroup[] = [
  {
    id: 'studentHome',
    items: [
      { id: 'dashboard', href: APP_ROUTES.STUDENT_DASHBOARD, icon: LayoutDashboard, exact: true },
      { id: 'liora', href: APP_ROUTES.STUDENT_LIORA, icon: Heart },
      { id: 'timetable', href: APP_ROUTES.STUDENT_TIMETABLE, icon: CalendarClock },
      { id: 'enrollments', href: APP_ROUTES.STUDENT_ENROLLMENTS, icon: ClipboardList },
      { id: 'assignments', href: APP_ROUTES.STUDENT_ASSIGNMENTS, icon: ClipboardCheck },
      { id: 'practiceLabs', href: APP_ROUTES.STUDENT_PRACTICE_LABS, icon: Code2 },
      { id: 'projects', href: APP_ROUTES.STUDENT_PROJECTS, icon: FolderKanban },
      { id: 'quizzes', href: APP_ROUTES.STUDENT_QUIZZES, icon: ListChecks },
      { id: 'quizResults', href: APP_ROUTES.STUDENT_QUIZ_RESULTS, icon: ClipboardCheck },
      { id: 'examinations', href: APP_ROUTES.STUDENT_EXAMS, icon: ShieldCheck },
      { id: 'gradebook', href: APP_ROUTES.STUDENT_GRADEBOOK, icon: GraduationCap },
      { id: 'academicStanding', href: APP_ROUTES.STUDENT_ACADEMIC_STANDING, icon: BarChart3 },
      { id: 'reports', href: APP_ROUTES.STUDENT_REPORTS, icon: BarChart3 },
      { id: 'certificates', href: APP_ROUTES.STUDENT_CERTIFICATES, icon: Award },
      { id: 'transcript', href: APP_ROUTES.STUDENT_TRANSCRIPT, icon: FileText },
      { id: 'semesterGrades', href: APP_ROUTES.STUDENT_SEMESTER, icon: BarChart3 },
      { id: 'myTeam', href: STUDENT_MY_TEAM, icon: UsersRound },
      { id: 'bookmarks', href: APP_ROUTES.STUDENT_BOOKMARKS, icon: Bookmark },
      { id: 'notes', href: APP_ROUTES.STUDENT_NOTES, icon: NotebookPen },
      { id: 'profile', href: APP_ROUTES.STUDENT_PROFILE, icon: UserRound },
    ],
  },
];

function isNavActive(pathname: string, href: string, exact?: boolean) {
  if (exact) {
    return pathname === href || pathname.endsWith(href);
  }
  return pathname === href || pathname.startsWith(`${href}/`) || pathname.endsWith(href);
}

function SidebarNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const t = useTranslations('dashboard.sidebar');
  const { user, permissions } = useAuth();

  const institutionConsole =
    Boolean(user?.institutionId) && can(permissions, PERMISSIONS.INSTITUTION_READ);

  const navGroups =
    user?.role === 'faculty'
      ? FACULTY_NAV_GROUPS
      : user?.role === 'student'
        ? STUDENT_NAV_GROUPS
        : user?.role === 'institution_admin' || institutionConsole
          ? NAV_GROUPS
          : [];

  return (
    <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4">
      {navGroups.map((group) => {
        const groupLabel = t(`groups.${group.id}`);
        return (
          <div key={group.id} className="space-y-1.5">
            {!collapsed ? (
              <p className="text-muted-foreground px-2 text-[11px] font-semibold uppercase tracking-wider">
                {groupLabel}
              </p>
            ) : (
              <Separator className="mx-1 my-1 opacity-60" />
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const label = t.has(`items.${item.id}`) ? t(`items.${item.id}`) : item.id;
                const active = !item.comingSoon && isNavActive(pathname, item.href, item.exact);
                const Icon = item.icon;
                if (item.comingSoon) {
                  return (
                    <li key={item.id}>
                      <span
                        title={collapsed ? `${label} (${t('comingSoon')})` : undefined}
                        className={cn(
                          'text-muted-foreground/70 flex cursor-not-allowed items-center gap-3 rounded-xl px-2.5 py-2 text-sm',
                          collapsed && 'justify-center px-2',
                        )}
                      >
                        <Icon className="size-4 shrink-0 opacity-60" />
                        {!collapsed ? (
                          <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                            <span className="truncate">{label}</span>
                            <span className="bg-muted text-muted-foreground shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                              {t('comingSoon')}
                            </span>
                          </span>
                        ) : null}
                      </span>
                    </li>
                  );
                }
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      title={collapsed ? label : undefined}
                      className={cn(
                        'group relative flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm transition-all duration-200',
                        active
                          ? 'bg-sidebar-accent text-sidebar-primary shadow-soft-sm font-medium'
                          : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground',
                        collapsed && 'justify-center px-2',
                      )}
                    >
                      {active ? (
                        <span
                          className="bg-sidebar-primary absolute inset-y-1 left-0 w-1 rounded-full"
                          aria-hidden
                        />
                      ) : null}
                      <Icon
                        className={cn(
                          'size-4 shrink-0',
                          active
                            ? 'text-sidebar-primary'
                            : 'text-muted-foreground group-hover:text-foreground',
                        )}
                      />
                      {!collapsed ? <span className="truncate">{label}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function SidebarFooter({ collapsed }: { collapsed: boolean }) {
  const { user } = useAuth();
  const tRoles = useTranslations('roles');
  const tCommon = useTranslations('common');
  const labels = useOrgLabels();
  const studentProfile = useMyStudentProfile(user?.role === 'student');
  const academicLine =
    user?.role === 'student' ? buildStudentAcademicSummary(studentProfile.data, labels) : null;
  const email = user?.email ?? tCommon('account');
  const roleKey = user?.role;
  const role =
    roleKey && tRoles.has(roleKey)
      ? tRoles(roleKey)
      : roleKey
        ? roleKey
            .split('_')
            .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
            .join(' ')
        : tCommon('account');

  return (
    <div className="border-sidebar-border border-t p-3">
      <div
        className={cn(
          'bg-sidebar-accent/50 flex items-center gap-3 rounded-xl p-2.5',
          collapsed && 'justify-center',
        )}
      >
        <div className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
          {(user ? (user.firstName[0] ?? user.email[0] ?? 'L') : 'L').toUpperCase()}
        </div>
        {!collapsed ? (
          <div className="min-w-0 flex-1">
            <p className="text-sidebar-foreground truncate text-sm font-medium">{email}</p>
            <p className="text-muted-foreground truncate text-xs">{academicLine ?? role}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function SidebarBrand({ collapsed }: { collapsed: boolean }) {
  const { user } = useAuth();
  const href = dashboardPathForRole(user?.role);
  return <Logo collapsed={collapsed} href={href} branding={user?.institutionBranding} />;
}

function DesktopSidebar() {
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const tCommon = useTranslations('common');

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 72 : 272 }}
      transition={{ type: 'spring', stiffness: 320, damping: 32 }}
      className="border-sidebar-border bg-sidebar text-sidebar-foreground sticky top-0 z-30 hidden h-svh shrink-0 flex-col border-r lg:flex print:hidden"
    >
      <div
        className={cn(
          'border-sidebar-border flex h-16 items-center border-b px-3',
          collapsed ? 'justify-center' : 'justify-between gap-2',
        )}
      >
        <SidebarBrand collapsed={collapsed} />
        <button
          type="button"
          onClick={toggleSidebar}
          className={cn(
            'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground inline-flex size-8 items-center justify-center rounded-lg transition-colors',
            collapsed &&
              'border-border bg-background shadow-soft-sm absolute right-[-12px] top-5 z-10 border',
          )}
          aria-label={collapsed ? tCommon('openNav') : tCommon('closeNav')}
        >
          {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
        </button>
      </div>
      <SidebarNav collapsed={collapsed} />
      <SidebarFooter collapsed={collapsed} />
    </motion.aside>
  );
}

function MobileDrawer() {
  const open = useUIStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUIStore((s) => s.setMobileNavOpen);
  const tCommon = useTranslations('common');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [open, setMobileNavOpen]);

  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="bg-foreground/40 fixed inset-0 z-40 backdrop-blur-[2px] lg:hidden"
            onClick={() => {
              setMobileNavOpen(false);
            }}
            aria-hidden
          />
          <motion.aside
            key="drawer"
            initial={{ x: -320 }}
            animate={{ x: 0 }}
            exit={{ x: -320 }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className="border-sidebar-border bg-sidebar text-sidebar-foreground shadow-soft-lg fixed inset-y-0 left-0 z-50 flex w-[min(100vw-2.5rem,18rem)] max-w-full flex-col border-r lg:hidden"
          >
            <div className="border-sidebar-border flex h-16 items-center justify-between border-b px-4">
              <SidebarBrand collapsed={false} />
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                }}
                className="text-muted-foreground hover:bg-sidebar-accent hover:text-foreground inline-flex size-8 items-center justify-center rounded-lg"
                aria-label={tCommon('closeNav')}
              >
                <ChevronLeft className="size-4" />
              </button>
            </div>
            <SidebarNav
              collapsed={false}
              onNavigate={() => {
                setMobileNavOpen(false);
              }}
            />
            <SidebarFooter collapsed={false} />
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}

export function AppSidebar() {
  return (
    <>
      <DesktopSidebar />
      <MobileDrawer />
    </>
  );
}
