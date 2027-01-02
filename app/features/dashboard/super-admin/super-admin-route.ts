import { AppUserListRole } from '~/shared/api/generated/model/app-users/appUserListRole'
import { OffboardingCaseListRoleFlag } from '~/shared/api/generated/model/offboarding-cases/offboardingCaseListRoleFlag'
import { WorkspaceListFlag } from '~/shared/api/generated/model/workspaces/workspaceListFlag'
import { DepartmentStatus } from './departments/enums/department-status'
import { isMonitoringView } from './operations/monitoring-views'
import { personnelSection, type PersonnelFormRoute } from './personnel/personnel-navigation'
import {
  CORRECT_EMPLOYEE_PATH,
  NEW_EMPLOYEE_PATH,
  SUPER_ADMIN_PATH,
  employeeCorrectionPath,
  isValidSuperAdminTab,
  personnelPath
} from './super-admin-nav'

type SuperAdminRoute = { redirect: string } | { form?: PersonnelFormRoute }

// Only keep child parameters belonging to the active menu branch. Validate before mounting any query.
export function resolveSuperAdminRoute(pathname: string, params: URLSearchParams): SuperAdminRoute {
  const read = (key: string) => (params.getAll(key).length === 1 ? params.get(key) : null)
  const id = (key: string) => {
    const value = read(key)
    return value && /^[a-zA-Z0-9_-]+$/.test(value) ? value : null
  }
  const employeeId = id('employeeId')
  if (pathname !== SUPER_ADMIN_PATH) {
    if (pathname === NEW_EMPLOYEE_PATH)
      return params.size ? { redirect: NEW_EMPLOYEE_PATH } : { form: { action: 'create' } }
    if (pathname === CORRECT_EMPLOYEE_PATH && employeeId)
      return params.size === 1
        ? { form: { action: 'update', employeeId } }
        : { redirect: employeeCorrectionPath(employeeId) }
    if (pathname === SUPER_ADMIN_PATH + '/') return { redirect: SUPER_ADMIN_PATH + (params.size ? '?' + params : '') }
    return { redirect: personnelPath() }
  }

  const tab = read('tab')
  if (tab === 'audit') return { redirect: SUPER_ADMIN_PATH + '?tab=operations&view=auditTrail' }
  const next = new URLSearchParams()
  const keep = (key: string, value = read(key)) => {
    if (value) next.set(key, value)
  }
  const keepOption = (key: string, options: readonly string[]) => {
    const value = read(key)
    if (value && options.includes(value)) keep(key, value)
  }
  const keepPage = (key: string) => {
    const value = read(key)
    if (value && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value))) keep(key, value)
  }
  if (isValidSuperAdminTab(tab) || tab === 'accounts') keep('tab')
  const action = read('action')
  const view = read('view')
  switch (tab) {
    case 'accounts':
      // Bookmarks are resolved to personnel by AccountBookmarkRedirect, never a standalone view.
      keep('id', id('id'))
      keep('workspaceId', id('workspaceId'))
      keepOption('section', ['responsibilities'])
      keepOption('action', ['invite'])
      break
    case 'personnel': {
      const section = params.has('section') ? personnelSection(read('section')) : 'employees'
      if (!section) break
      keep('section')
      if (section === 'imports') keep('importId', id('importId'))
      if (section === 'leaves') keep('longLeaveId', id('longLeaveId'))
      if (section === 'notices') keep('noticeId', id('noticeId'))
      if (section === 'offboarding') {
        keep('offboardingId', id('offboardingId'))
        keepOption('roleFlag', Object.values(OffboardingCaseListRoleFlag))
      }
      if (section === 'employees') {
        keepOption('role', Object.values(AppUserListRole))
        if (employeeId) {
          keep('employeeId', employeeId)
          if (read('personnelView') === 'transfers') {
            keep('personnelView')
            keep('transferId', id('transferId'))
          }
        } else if (!params.has('employeeId')) {
          if (action === 'invite') keep('action')
          if (action === 'handover' && (!params.has('workspaceId') || id('workspaceId'))) {
            keep('action')
            keep('workspaceId', id('workspaceId'))
          }
        }
      }
      break
    }
    case 'departments':
      keepPage('page')
      keep('search')
      keepOption('status', Object.values(DepartmentStatus))
      if (view === 'warnings') {
        keep('view')
        keepPage('listPage')
      }
      if (params.has('departmentId')) keep('departmentId', id('departmentId'))
      else if (params.has('departmentCode')) keep('departmentCode')
      else if (!view && action === 'create') keep('action')
      break
    case 'operations':
      if (isMonitoringView(view)) keep('view')
      if (view === 'workspaces') {
        keep('workspaceId', id('workspaceId'))
        keepOption('flag', Object.values(WorkspaceListFlag))
      }
      break
    case 'policies': {
      keepPage('policyPage')
      const page = read('policyView')
      if (!id('policy') || (page !== 'detail' && page !== 'report' && page !== 'draft')) break
      keep('policy')
      keep('policyView')
      if (page === 'detail') {
        keepPage('policyVersion')
        keepPage('policyHistoryPage')
      }
      if (page === 'report') keepPage('policyReportPage')
      break
    }
  }
  if (next.size !== params.size) return { redirect: SUPER_ADMIN_PATH + (next.size ? '?' + next : '') }
  return {}
}
