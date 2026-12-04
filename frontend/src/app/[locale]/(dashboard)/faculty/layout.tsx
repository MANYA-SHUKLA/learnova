'use client';

import { Card, CardContent } from '@learnova/ui';
import { useEffect, type ReactNode } from 'react';
import { RoleRouteLoading } from '@/components/shared/role-route-loading';
import { dashboardPathForRole } from '@/lib/auth/redirects';
import { isPathAllowedForRole } from '@/lib/auth/role-routes';
import { usePathname, useRouter } from '@/lib/i18n/routing';
import { useAuth } from '@/providers/auth-provider';

/** Faculty route group — blocks institution_admin and student roles. */
export default function FacultyLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, isAuthenticated } = useAuth();
  const allowed = user?.role === 'faculty' && isPathAllowedForRole(pathname, 'faculty');

  useEffect(() => {
    if (isLoading || !isAuthenticated || !user) return;
    if (user.role !== 'faculty') {
      router.replace(
        user.role === 'student'
          ? '/forbidden?from=' + encodeURIComponent(pathname)
          : dashboardPathForRole(user.role),
      );
    }
  }, [isLoading, isAuthenticated, user, pathname, router]);

  if (isLoading || !user || !allowed) {
    return <RoleRouteLoading>{children}</RoleRouteLoading>;
  }

  if (!allowed) {
    return (
      <Card className="shadow-soft-md rounded-2xl">
        <CardContent className="text-muted-foreground pt-6 text-sm">Access denied.</CardContent>
      </Card>
    );
  }

  return children;
}
