import { getOnboardingChecklistGetQueryKey } from '~/shared/api/generated/operations/onboarding/onboarding-checklist-get'
import { getSuperAdminWatchGetQueryKey } from '~/shared/api/generated/operations/super-admin-watch/super-admin-watch-get'
import { getSuperAdminDashboardGetQueryKey } from '~/shared/api/generated/operations/dashboards/super-admin-dashboard-get'
import { getEmployeeListQueryKey } from '~/shared/api/generated/operations/employees/employee-list'

import { getDepartmentWarningListQueryKey } from '~/shared/api/generated/operations/departments/department-warning-list'

export const organizationSummaryQueryKeys = [
  getDepartmentWarningListQueryKey(),
  getOnboardingChecklistGetQueryKey(),
  getSuperAdminWatchGetQueryKey(),
  getSuperAdminDashboardGetQueryKey(),
  getEmployeeListQueryKey()
]
