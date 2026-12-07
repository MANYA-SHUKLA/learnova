import type { ReactNode } from 'react';
import { DashboardGroupLayoutClient } from '@/components/shared/dashboard-group-layout-client';

export default function DashboardGroupLayout({ children }: { children: ReactNode }) {
  return <DashboardGroupLayoutClient>{children}</DashboardGroupLayoutClient>;
}
