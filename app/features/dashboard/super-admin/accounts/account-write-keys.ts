import { getAppUserListQueryKey } from '~/shared/api/generated/operations/app-users/app-user-list'
import { getAccountCandidatesListQueryKey } from '~/shared/api/generated/operations/app-users/account-candidates-list'
import { getMeGetQueryKey } from '~/shared/api/generated/operations/me/me-get'
import { getSuperAdminWatchGetQueryKey } from '~/shared/api/generated/operations/super-admin-watch/super-admin-watch-get'
import { getAppUserGetQueryKey } from '~/shared/api/generated/operations/app-users/app-user-get'
import { getOnboardingChecklistGetQueryKey } from '~/shared/api/generated/operations/onboarding/onboarding-checklist-get'
import { getDepartmentListQueryKey } from '~/shared/api/generated/operations/departments/department-list'
import { getEmployeeListQueryKey } from '~/shared/api/generated/operations/employees/employee-list'
import { getEmployeeGetQueryKey } from '~/shared/api/generated/operations/employees/employee-get'
import { getSuperAdminDashboardGetQueryKey } from '~/shared/api/generated/operations/dashboards/super-admin-dashboard-get'

export function accountWriteKeys(id?: string, employeeId?: string) {
  return [
    getAppUserListQueryKey(),
    getAccountCandidatesListQueryKey(),
    getMeGetQueryKey(),
    getSuperAdminWatchGetQueryKey(),
    getOnboardingChecklistGetQueryKey(),
    getDepartmentListQueryKey(),
    getEmployeeListQueryKey(),
    getSuperAdminDashboardGetQueryKey(),
    ...(employeeId ? [getEmployeeGetQueryKey(employeeId)] : []),
    ...(id ? [getAppUserGetQueryKey(id)] : [])
  ]
}
