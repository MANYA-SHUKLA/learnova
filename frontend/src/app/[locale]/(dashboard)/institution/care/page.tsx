'use client';

import { PERMISSIONS } from '@learnova/constants';
import { PermissionGate } from '@/components/shared/protected-route';
import { CareAlertsPage } from '@/features/support';

export default function InstitutionCarePage() {
  return (
    <PermissionGate permission={PERMISSIONS.INSTITUTION_READ}>
      <CareAlertsPage />
    </PermissionGate>
  );
}
