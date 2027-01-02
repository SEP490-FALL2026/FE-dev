import type { UserRole } from '~/entities/user-role/user-role'
import type { NotificationTarget } from './notification-target'

const uuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)

/** Maps a server-authorized operation to an existing local dashboard screen. */
export function serverNotificationTarget(value: unknown, role: UserRole): NotificationTarget | undefined {
  if (!value || typeof value !== 'object') return
  const target = value as { operationId?: unknown; pathParams?: unknown }
  if (
    typeof target.operationId !== 'string' ||
    !target.pathParams ||
    typeof target.pathParams !== 'object' ||
    Array.isArray(target.pathParams)
  )
    return
  const params = target.pathParams as Record<string, unknown>
  const id = uuid(params.id) ? params.id : undefined
  const detail = (tab: string, extra: Record<string, string> = {}): NotificationTarget | undefined =>
    id ? { tab, params: { id, ...extra } } : undefined
  const year = String(params.year ?? '')
  const validYear = /^\d{4}$/.test(year) && Number(year) >= 2000 && Number(year) <= 2200
  if (
    target.operationId === 'policyGet' &&
    ['finance', 'spending-approver', 'super-admin', 'it-admin'].includes(role)
  ) {
    const code = params.code
    return typeof code === 'string' && /^POL-[A-Z0-9]+$/.test(code)
      ? {
          tab: 'policies',
          params: role === 'super-admin' ? { policy: code, policyView: 'detail' } : { policyCode: code }
        }
      : undefined
  }
  if (role === 'employee' || role === 'manager') {
    switch (target.operationId) {
      case 'meDepartmentTransferGet':
        return { tab: 'overview', params: { personnelNotice: 'transfer' } }
      case 'meDepartureNoticeGet':
        return { tab: 'overview', params: { personnelNotice: 'departure' } }
      case 'saasIssueGet':
        return detail('issue-detail')
      case 'assignmentExpiryReminderList':
        return role === 'manager'
          ? { tab: 'team-software', params: { toolsView: 'expiry' } }
          : { tab: 'my-software', params: { accessList: 'expiry' } }
    }
  }
  switch (role) {
    case 'employee':
      switch (target.operationId) {
        case 'accessRequestGet':
          return detail('request-detail')
        case 'returnRequestGet':
          return detail('return-detail')
        case 'meDepartmentSoftwareList':
          return { tab: 'create-request', params: { mode: 'individual' } }
        case 'meSoftwareRightList':
          return { tab: 'my-software', params: {} }
      }
      break
    case 'manager':
      switch (target.operationId) {
        case 'meSoftwareRightList':
          return { tab: 'team-software', params: { toolsView: 'mine' } }
        case 'accessRequestGet':
          return detail('request-approval')
        case 'returnRequestGet':
          return detail('return-detail')
        case 'ghostSeatRecommendationGet':
          return detail('ghost-seat-detail')
        case 'ghostSeatQueueList':
          return { tab: 'ghost-seat-review', params: {} }
        case 'ghostSeatExemptionList':
          return { tab: 'ghost-seat-review', params: { ghostView: 'exemptions' } }
        case 'meDepartmentSoftwareList':
          return { tab: 'team-software', params: { toolsView: 'department' } }
        case 'departmentSoftwareProposalList':
          return { tab: 'team-software', params: { toolsView: 'department', proposalView: 'history' } }
        case 'budgetMine':
        case 'budgetMineVersionList':
          return { tab: 'annual-budget', params: {} }
        case 'budgetReviewPeriodGet':
          return id ? { tab: 'annual-budget', params: { budgetView: 'reviews', reviewId: id } } : undefined
        case 'budgetReviewPeriodList':
          return { tab: 'annual-budget', params: { budgetView: 'reviews' } }
        case 'budgetAdjustmentList':
          return { tab: 'annual-budget', params: { budgetView: 'adjustments' } }
        case 'budgetAdjustmentRequestList':
          return { tab: 'annual-budget', params: { budgetView: 'requests' } }
        case 'budgetReviewFiguresGet':
          return { tab: 'annual-budget', params: { budgetView: 'reviews' } }
        case 'budgetCommitmentList':
          return { tab: 'annual-budget', params: { budgetView: 'commitments' } }
      }
      break
    case 'it-admin':
      switch (target.operationId) {
        case 'stockIdleTaskList':
          return { tab: 'stock-review', params: { stockView: 'tasks' } }
        case 'accessRequestGet':
          return id ? { tab: 'provisioning', params: { requestContextId: id } } : undefined
        case 'purchaseInvoiceGet':
          return id ? { tab: 'purchase-invoices', params: { invoiceId: id } } : undefined
        case 'invoiceTaskGet':
          return id ? { tab: 'purchase-invoices', params: { view: 'tasks', invoiceTaskId: id } } : undefined
        case 'invoiceTaskList':
          return { tab: 'purchase-invoices', params: { view: 'tasks' } }
        case 'ghostSeatRecommendationGet':
          return id ? { tab: 'license-optimization', params: { recommendation: id } } : undefined
        case 'provisioningTaskGet':
        case 'provisioningTaskEvidenceFileList':
          return detail('provisioning', { queue: 'tasks' })
        case 'offboardingCaseGet':
          return detail('offboarding')
        case 'saasIssueGet':
          return detail('saas-issues')
        case 'departmentTransferGet':
          return detail('transfers')
        case 'subscriptionRenewalGet':
          return detail('renewals')
        case 'usageSourceList':
          return { tab: 'usage-import', params: {} }
        case 'deviceStopRequestList':
          return { tab: 'device-collectors', params: { deviceView: 'stopRequests' } }
        case 'deviceReturnTaskList':
          return { tab: 'device-collectors', params: { deviceView: 'returns' } }
        case 'subscriptionGet':
          return id ? { tab: 'workspaces', params: { subscriptionId: id } } : undefined
        case 'workspaceGet':
          return detail('workspaces')
        case 'licenseLotGet':
          return id ? { tab: 'shared-stock', params: {} } : undefined
      }
      break
    case 'finance':
      switch (target.operationId) {
        case 'subscriptionGet':
          return id ? { tab: 'saas-cost', params: { id: `subscription:${id}` } } : undefined
        case 'workspaceGet':
          return id ? { tab: 'saas-cost', params: { catalogView: 'workspaces' } } : undefined
        case 'licenseLotGet':
          return id ? { tab: 'stock-review', params: { id: `lot:${id}` } } : undefined
        case 'accessRequestGet':
          return detail('request-monitor')
        case 'budgetProposalGet':
          return detail('annual-proposals')
        case 'budgetVersionGet':
          return detail('budget-negotiation')
        case 'budgetReviewPeriodGet':
          return detail('period-close')
        case 'spendBatchGet':
          return detail('spend-batches')
        case 'purchaseInvoiceGet':
          return detail('purchase-invoices')
        case 'budgetCycleGet':
          return validYear ? { tab: 'budget-cycles', params: { id: year } } : undefined
        case 'budgetReviewPeriodList':
          return { tab: 'period-close', params: {} }
        case 'budgetAdjustmentList':
          return { tab: 'budget-adjustments', params: {} }
        case 'budgetAdjustmentRequestList':
          return { tab: 'budget-adjustments', params: { id: 'requests' } }
        case 'seatMonthChargeList':
          return { tab: 'seat-charges', params: {} }
        case 'stockIdleTaskList':
          return { tab: 'stock-review', params: { id: 'tasks' } }
        case 'operatingParameterList':
          return { tab: 'budget-parameters', params: {} }
        case 'subscriptionDeadlineEventList':
        case 'subscriptionRenewalList':
          return { tab: 'saas-cost', params: { catalogView: 'renewals' } }
      }
      break
    case 'spending-approver':
      switch (target.operationId) {
        case 'accessRequestGet':
          return detail('request')
        case 'spendBatchGet':
          return detail('batch')
        case 'budgetVersionGet':
          return detail('annual-budget')
        case 'budgetReviewPeriodGet':
          return id ? { tab: 'in-year', params: { id: `period:${id}` } } : undefined
        case 'budgetCycleGet':
          return validYear ? { tab: 'annual-budget', params: { id: `cycle:${year}` } } : undefined
        case 'budgetReviewPeriodList':
          return { tab: 'in-year', params: { id: 'section:periods' } }
        case 'budgetAdjustmentList':
          return { tab: 'in-year', params: { id: 'section:adjustments' } }
        case 'subscriptionDeadlineEventList':
          return { tab: 'in-year', params: { id: 'section:deadlines' } }
      }
      break
    case 'super-admin':
      switch (target.operationId) {
        case 'invoiceTaskGet':
        case 'invoiceTaskList':
        case 'vendorAccountDiscrepancyList':
        case 'outOfProcessCaseList':
          return undefined
        case 'employeeGet':
          return id ? { tab: 'personnel', params: { employeeId: id } } : undefined
        case 'departmentGet':
          return id ? { tab: 'departments', params: { departmentId: id } } : undefined
        case 'personnelNoticeGet':
          return id ? { tab: 'personnel', params: { section: 'notices', noticeId: id } } : undefined
        case 'offboardingCaseGet':
          return id ? { tab: 'personnel', params: { section: 'offboarding', offboardingId: id } } : undefined
        case 'longLeaveGet':
          return id ? { tab: 'personnel', params: { section: 'leaves', longLeaveId: id } } : undefined
        case 'workspaceGet':
          return id ? { tab: 'operations', params: { view: 'workspaces', workspaceId: id } } : undefined
        case 'stepCongestionList':
          return { tab: 'operations', params: {} }
        case 'departmentItSubstituteList':
          return { tab: 'departments', params: id ? { departmentId: id } : {} }
        case 'unplacedWorkDesignationList':
          return { tab: 'operations', params: { view: 'unplacedWork' } }
        case 'provisioningTaskEvidenceFileList':
          return undefined
      }
      break
  }
}
