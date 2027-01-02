import type { UserRole } from '~/entities/user-role/user-role'
import { serverNotificationTarget } from './server-notification-target'
import { NOTIFICATION_SUBJECT as SUBJECT } from './enums/notification-subject'
import type { NotificationListResponseDtoDataItemsItem } from '~/shared/api/generated/model'

const uuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)
export type NotificationTarget = { tab: string; params: Record<string, string> }
/** Build local dashboard targets only. Never navigate to params.viewPath or arbitrary server URLs. */
export function notificationTarget(
  notification: NotificationListResponseDtoDataItemsItem,
  role: UserRole
): NotificationTarget | undefined {
  const personal = role === 'employee' || role === 'manager'
  // Newer contracts provide an authorization-aware target. Explicit null means no destination.
  if (Object.hasOwn(notification, 'target')) {
    const target = notification.target
    if (personal && !target) return
    if (target === null && notification.code === 'BUDGET_NEXT_YEAR_MISSING' && !notification.subject) {
      return budgetNextYearMissingTarget(notification.params, role)
    }
    const destination = serverNotificationTarget(target, role)
    if (
      role === 'super-admin' &&
      target?.operationId === 'departmentTransferGet' &&
      uuid(target.pathParams.id) &&
      uuid(notification.params.employeeId)
    ) {
      return {
        tab: 'personnel',
        params: {
          employeeId: notification.params.employeeId,
          personnelView: 'transfers',
          transferId: target.pathParams.id
        }
      }
    }
    if (
      role === 'manager' &&
      target?.operationId === 'meDepartmentSoftwareList' &&
      notification.code === 'DEPARTMENT_SOFTWARE_PROPOSAL_DECIDED' &&
      destination
    ) {
      destination.params.proposalView = 'history'
    }
    if (destination?.tab === 'annual-budget' && role === 'manager') {
      const year = notification.params.year
      const departmentId = notification.params.departmentId
      if (typeof year === 'number' && Number.isInteger(year) && year >= 2000 && year <= 2200)
        destination.params.year = String(year)
      if (uuid(departmentId)) destination.params.departmentId = departmentId
    }
    return destination
  }
  if (role === 'super-admin') return
  const { subject, params, code } = notification
  if (personal && code === 'PLAN_SWITCH_OLD_PLAN_REVOKING') {
    const planId = uuid(params.planId) ? params.planId : params.newPlanId
    if (role === 'manager')
      return { tab: 'team-software', params: { toolsView: 'mine', ...(uuid(planId) ? { planId } : {}) } }
    return { tab: 'my-software', params: { accessList: 'software', ...(uuid(planId) ? { planId } : {}) } }
  }
  if (code === 'BUDGET_NEXT_YEAR_MISSING' && !subject) {
    return budgetNextYearMissingTarget(params, role)
  }
  if (role === 'it-admin') {
    if (subject?.type === SUBJECT.INVOICE_TASK && uuid(subject.id))
      return { tab: 'purchase-invoices', params: { view: 'tasks', invoiceTaskId: subject.id } }
    if (subject?.type === 'PURCHASE_INVOICE' && uuid(subject.id))
      return { tab: 'purchase-invoices', params: { invoiceId: subject.id } }
    if (
      subject?.type === SUBJECT.POLICY_VERSION &&
      typeof params.policyCode === 'string' &&
      /^POL-[A-Z0-9]+$/.test(params.policyCode)
    ) {
      return {
        tab: 'policies',
        params: {
          policyCode: params.policyCode,
          ...(typeof params.versionNumber === 'number' &&
          Number.isInteger(params.versionNumber) &&
          params.versionNumber > 0
            ? { version: String(params.versionNumber) }
            : {})
        }
      }
    }
    return
  }
  if (!['employee', 'manager', 'finance', 'spending-approver'].includes(role)) return
  const id = uuid(subject?.id) ? subject.id : undefined
  const manager = role === 'manager'
  if (
    role !== 'employee' &&
    role !== 'manager' &&
    subject?.type === SUBJECT.POLICY_VERSION &&
    typeof params.policyCode === 'string' &&
    /^POL-[A-Z0-9]+$/.test(params.policyCode)
  ) {
    return {
      tab: 'policies',
      params: {
        policyCode: params.policyCode,
        ...(typeof params.versionNumber === 'number' &&
        Number.isInteger(params.versionNumber) &&
        params.versionNumber > 0
          ? { version: String(params.versionNumber) }
          : {})
      }
    }
  }
  if (role !== 'employee' && role !== 'manager') return
  if (id && subject?.type === SUBJECT.ACCESS_REQUEST)
    return { tab: manager ? 'request-approval' : 'request-detail', params: { id } }
  if (id && subject?.type === SUBJECT.RETURN_REQUEST) return { tab: 'return-detail', params: { id } }
  if (manager && id && subject?.type === SUBJECT.GHOST_SEAT_RECOMMENDATION)
    return { tab: 'ghost-seat-detail', params: { id } }
  if (manager && (subject?.type.startsWith('BUDGET_') || code === 'BUDGET_THRESHOLD_REACHED')) {
    const year = params.year
    if (typeof year !== 'number' || !Number.isInteger(year) || year < 2000 || year > 2200) return
    const target: NotificationTarget = { tab: 'annual-budget', params: { year: String(year) } }
    if (uuid(params.departmentId)) target.params.departmentId = params.departmentId
    if (id && subject?.type === SUBJECT.BUDGET_PROPOSAL) target.params.proposalId = id
    if (id && subject?.type === SUBJECT.BUDGET_VERSION) target.params.versionId = id
    if (subject?.type === SUBJECT.BUDGET_REVIEW_PERIOD) {
      target.params.budgetView = 'reviews'
      if (id) target.params.reviewId = id
    }
    if (subject?.type === SUBJECT.BUDGET_ADJUSTMENT) {
      target.params.budgetView = 'adjustments'
      if (id) target.params.adjustmentId = id
    }
    return target
  }
  if (!manager && subject?.type === SUBJECT.LICENSE_ASSIGNMENT && id) return { tab: 'software-detail', params: { id } }
  if (code === 'USAGE_TRACKING_NOTICE') return { tab: manager ? 'profile' : 'privacy', params: {} }
  if (!subject && uuid(params.requestId) && /^(REQUEST_|STEP_|COMMITMENT_)/.test(code))
    return { tab: manager ? 'request-approval' : 'request-detail', params: { id: params.requestId } }
}

function budgetNextYearMissingTarget(params: Record<string, unknown>, role: UserRole): NotificationTarget | undefined {
  const year = params.year
  const validYear = typeof year === 'number' && Number.isInteger(year) && year >= 2000 && year <= 2200
  if (role === 'manager') {
    const nextParams: Record<string, string> = validYear ? { year: String(year) } : {}
    if (uuid(params.departmentId)) nextParams.departmentId = params.departmentId
    return { tab: 'annual-budget', params: nextParams }
  }
  if (role === 'finance') {
    return { tab: 'budget-cycles', params: validYear ? { id: String(year) } : {} }
  }
  if (role === 'spending-approver') {
    return { tab: 'annual-budget', params: validYear ? { id: `cycle:${year}` } : {} }
  }
  return undefined
}
