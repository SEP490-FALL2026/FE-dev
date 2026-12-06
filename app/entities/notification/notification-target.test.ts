import { describe, expect, it } from 'vitest'
import type { NotificationListResponseDtoDataItemsItem } from '~/shared/api/generated/model'
import { notificationTarget } from './notification-target'

const id = '3f6c2a1e-7b4d-4c8e-9a21-000000000101'
const notification = (target: unknown) =>
  ({
    id,
    code: 'STEP_ASSIGNED',
    subject: { type: 'ACCESS_REQUEST', id },
    params: {},
    createdAt: '',
    readAt: null,
    target
  }) as NotificationListResponseDtoDataItemsItem

describe('notification target', () => {
  it('opens answered budget requests in the manager budget workspace with their fiscal year', () => {
    const item = {
      ...notification({ operationId: 'budgetAdjustmentRequestList', pathParams: {} }),
      code: 'BUDGET_ADJUSTMENT_REQUEST_ANSWERED',
      params: { year: 2026, departmentId: id }
    }
    expect(notificationTarget(item, 'manager')).toEqual({
      tab: 'annual-budget',
      params: { budgetView: 'requests', year: '2026', departmentId: id }
    })
    expect(notificationTarget(item, 'spending-approver')).toBeUndefined()
  })
  it('opens current budget indicators for the manager and preserves an explicit null target', () => {
    const item = { ...notification({ operationId: 'budgetReviewFiguresGet', pathParams: {} }), params: { year: 2026 } }
    expect(notificationTarget(item, 'manager')).toEqual({
      tab: 'annual-budget',
      params: { budgetView: 'reviews', year: '2026' }
    })
    expect(notificationTarget({ ...item, target: null }, 'manager')).toBeUndefined()
  })
  it('opens the old plan rights when a plan-switch notification has an explicit null target', () => {
    const item = {
      ...notification(null),
      code: 'PLAN_SWITCH_OLD_PLAN_REVOKING',
      subject: { type: 'PROVISIONING_TASK', id },
      params: { planId: id }
    }
    expect(notificationTarget(item, 'employee')).toEqual({
      tab: 'my-software',
      params: { accessList: 'software', planId: id }
    })
    expect(notificationTarget(item, 'manager')).toEqual({
      tab: 'team-software',
      params: { toolsView: 'mine', planId: id }
    })
  })
  it('opens an authorized invoice task in the IT task view using its target identifier', () => {
    const taskId = '3f6c2a1e-7b4d-4c8e-9a21-000000000202'
    expect(
      notificationTarget(notification({ operationId: 'invoiceTaskGet', pathParams: { id: taskId } }), 'it-admin')
    ).toEqual({ tab: 'purchase-invoices', params: { view: 'tasks', invoiceTaskId: taskId } })
    expect(notificationTarget(notification({ operationId: 'invoiceTaskList', pathParams: {} }), 'it-admin')).toEqual({
      tab: 'purchase-invoices',
      params: { view: 'tasks' }
    })
  })
  it('does not link Finance notifications to the removed out-of-process screen', () => {
    expect(
      notificationTarget(notification({ operationId: 'outOfProcessCaseList', pathParams: {} }), 'finance')
    ).toBeUndefined()
  })
  it('does not link Super Admin notifications to removed monitoring tabs', () => {
    expect(
      notificationTarget(notification({ operationId: 'invoiceTaskGet', pathParams: { id } }), 'super-admin')
    ).toBeUndefined()
    expect(
      notificationTarget(notification({ operationId: 'invoiceTaskList', pathParams: {} }), 'super-admin')
    ).toBeUndefined()
    expect(
      notificationTarget(notification({ operationId: 'vendorAccountDiscrepancyList', pathParams: {} }), 'super-admin')
    ).toBeUndefined()
    expect(
      notificationTarget(notification({ operationId: 'outOfProcessCaseList', pathParams: {} }), 'super-admin')
    ).toBeUndefined()
    expect(
      notificationTarget({ ...notification(null), code: 'MACHINE_ACCOUNT_FLAG_SET' }, 'super-admin')
    ).toBeUndefined()
    expect(
      notificationTarget(
        notification({ operationId: 'invoiceTaskGet', pathParams: { id: '../unsafe' } }),
        'super-admin'
      )
    ).toBeUndefined()
  })
  it.each(['employee', 'manager', 'finance', 'spending-approver'] as const)(
    'keeps invoice task destinations closed for %s without a mounted task screen',
    (role) => {
      expect(
        notificationTarget(notification({ operationId: 'invoiceTaskGet', pathParams: { id } }), role)
      ).toBeUndefined()
      expect(notificationTarget(notification({ operationId: 'invoiceTaskList', pathParams: {} }), role)).toBeUndefined()
    }
  )
  it.each(['../unsafe', '', 'invoice-task-1', null, undefined])('rejects invoice task identifier %s', (taskId) => {
    expect(
      notificationTarget(notification({ operationId: 'invoiceTaskGet', pathParams: { id: taskId } }), 'it-admin')
    ).toBeUndefined()
  })
  it('opens legacy invoice task subjects only for IT and honors an explicit null destination', () => {
    const item = {
      id,
      code: 'INVOICE_TASK_OVERDUE',
      subject: { type: 'INVOICE_TASK', id },
      params: {},
      title: 'Invoice task overdue',
      message: 'Submit the invoice for this period.',
      createdAt: '',
      readAt: null
    } as NotificationListResponseDtoDataItemsItem
    expect(notificationTarget(item, 'it-admin')).toEqual({
      tab: 'purchase-invoices',
      params: { view: 'tasks', invoiceTaskId: id }
    })
    for (const role of ['employee', 'manager', 'finance', 'spending-approver', 'super-admin'] as const)
      expect(notificationTarget(item, role)).toBeUndefined()
    expect(notificationTarget({ ...item, target: null }, 'it-admin')).toBeUndefined()
    expect(
      notificationTarget({ ...item, subject: { type: 'INVOICE_TASK', id: '../unsafe' } }, 'it-admin')
    ).toBeUndefined()
  })
  it('opens IT stock tasks and plan change requests from authorized notification targets', () => {
    expect(notificationTarget(notification({ operationId: 'stockIdleTaskList', pathParams: {} }), 'it-admin')).toEqual({
      tab: 'stock-review',
      params: { stockView: 'tasks' }
    })
    expect(
      notificationTarget(notification({ operationId: 'accessRequestGet', pathParams: { id } }), 'it-admin')
    ).toEqual({ tab: 'provisioning', params: { requestContextId: id } })
    expect(
      notificationTarget(notification({ operationId: 'stockIdleTaskList', pathParams: {} }), 'employee')
    ).toBeUndefined()
  })
  it.each(['finance', 'spending-approver'] as const)('opens published policies in the %s workspace', (role) => {
    expect(
      notificationTarget(notification({ operationId: 'policyGet', pathParams: { code: 'POL-01' } }), role)
    ).toEqual({ tab: 'policies', params: { policyCode: 'POL-01' } })
  })
  it('opens the authorized subscription for Finance without exposing it to request roles', () => {
    const item = notification({ operationId: 'subscriptionGet', pathParams: { id } })
    expect(notificationTarget(item, 'finance')).toEqual({ tab: 'saas-cost', params: { id: `subscription:${id}` } })
    for (const role of ['employee', 'manager', 'spending-approver'] as const)
      expect(notificationTarget(item, role)).toBeUndefined()
    expect(
      notificationTarget(notification({ operationId: 'subscriptionGet', pathParams: { id: '../bad' } }), 'finance')
    ).toBeUndefined()
  })
  it('opens IT subscriptions under Workspaces', () => {
    expect(
      notificationTarget(notification({ operationId: 'subscriptionGet', pathParams: { id } }), 'it-admin')
    ).toEqual({
      tab: 'workspaces',
      params: { subscriptionId: id }
    })
  })
  it('opens an IT provisioning task using the authorized target', () => {
    expect(
      notificationTarget(notification({ operationId: 'provisioningTaskGet', pathParams: { id } }), 'it-admin')
    ).toEqual({ tab: 'provisioning', params: { id, queue: 'tasks' } })
  })
  it('opens a finance budget proposal and an approver version', () => {
    expect(
      notificationTarget(notification({ operationId: 'budgetProposalGet', pathParams: { id } }), 'finance')
    ).toEqual({ tab: 'annual-proposals', params: { id } })
    expect(
      notificationTarget(notification({ operationId: 'budgetVersionGet', pathParams: { id } }), 'spending-approver')
    ).toEqual({ tab: 'annual-budget', params: { id } })
  })
  it('opens a super admin employee profile', () => {
    expect(notificationTarget(notification({ operationId: 'employeeGet', pathParams: { id } }), 'super-admin')).toEqual(
      { tab: 'personnel', params: { employeeId: id } }
    )
  })
  it('uses the authorized request identifier instead of the unrelated subject', () => {
    const requestId = '3f6c2a1e-7b4d-4c8e-9a21-000000000202'
    expect(
      notificationTarget(notification({ operationId: 'accessRequestGet', pathParams: { id: requestId } }), 'manager')
    ).toEqual({ tab: 'request-approval', params: { id: requestId } })
  })
  it('retains the year for a manager budget list target', () => {
    const item = { ...notification({ operationId: 'budgetMine', pathParams: {} }), params: { year: 2027 } }
    expect(notificationTarget(item, 'manager')).toEqual({ tab: 'annual-budget', params: { year: '2027' } })
  })
  it('does not infer a target when the server explicitly returns null', () => {
    expect(notificationTarget(notification(null), 'manager')).toBeUndefined()
  })
  it('opens a policy where an existing policy screen is available', () => {
    const item = notification({ operationId: 'policyGet', pathParams: { code: 'POL-123' } })
    expect(notificationTarget(item, 'employee')).toBeUndefined()
    expect(notificationTarget(item, 'finance')).toEqual({ tab: 'policies', params: { policyCode: 'POL-123' } })
    expect(notificationTarget(item, 'super-admin')).toEqual({
      tab: 'policies',
      params: { policy: 'POL-123', policyView: 'detail' }
    })
  })
  it('opens the IT ghost seat detail and manager proposal queue', () => {
    expect(
      notificationTarget(notification({ operationId: 'ghostSeatRecommendationGet', pathParams: { id } }), 'it-admin')
    ).toEqual({ tab: 'license-optimization', params: { recommendation: id } })
    expect(
      notificationTarget(notification({ operationId: 'departmentSoftwareProposalList', pathParams: {} }), 'manager')
    ).toEqual({ tab: 'team-software', params: { toolsView: 'proposals' } })
  })
  it('rejects unknown operations and invalid identifiers', () => {
    expect(
      notificationTarget(
        notification({ operationId: 'provisioningTaskGet', pathParams: { id: '../unsafe' } }),
        'it-admin'
      )
    ).toBeUndefined()
    expect(notificationTarget(notification({ operationId: 'unknown', pathParams: { id } }), 'it-admin')).toBeUndefined()
  })
  it('opens the mounted adjustment workspaces and keeps unsupported details closed', () => {
    expect(
      notificationTarget(notification({ operationId: 'budgetAdjustmentList', pathParams: {} }), 'finance')
    ).toEqual({ tab: 'budget-adjustments', params: {} })
    expect(
      notificationTarget(notification({ operationId: 'budgetAdjustmentRequestList', pathParams: {} }), 'finance')
    ).toEqual({ tab: 'budget-adjustments', params: { id: 'requests' } })
    expect(
      notificationTarget(
        notification({ operationId: 'budgetAdjustmentRequestList', pathParams: {} }),
        'spending-approver'
      )
    ).toBeUndefined()
    expect(
      notificationTarget(notification({ operationId: 'subscriptionRenewalGet', pathParams: { id } }), 'finance')
    ).toBeUndefined()
    expect(
      notificationTarget(notification({ operationId: 'budgetAdjustmentList', pathParams: {} }), 'spending-approver')
    ).toEqual({ tab: 'in-year', params: { id: 'section:adjustments' } })
    expect(
      notificationTarget(
        notification({ operationId: 'subscriptionDeadlineEventList', pathParams: {} }),
        'spending-approver'
      )
    ).toEqual({ tab: 'in-year', params: { id: 'section:deadlines' } })
    expect(
      notificationTarget(notification({ operationId: 'purchaseInvoiceGet', pathParams: { id } }), 'finance')
    ).toEqual({ tab: 'purchase-invoices', params: { id } })
  })
  it.each(['BUDGET_ADJUSTMENT_TO_POOL', 'BUDGET_ADJUSTMENT_FROM_POOL'])(
    'opens the Spending adjustment list for %s',
    (code) => {
      const item = {
        ...notification({ operationId: 'budgetAdjustmentList', pathParams: {} }),
        code,
        subject: { type: 'BUDGET_ADJUSTMENT', id },
        params: { adjustmentId: id, year: 2026, costCenterId: id }
      } as NotificationListResponseDtoDataItemsItem
      expect(notificationTarget(item, 'spending-approver')).toEqual({
        tab: 'in-year',
        params: { id: 'section:adjustments' }
      })
    }
  )

  it('opens Manager review details with notification year and department context', () => {
    const item = {
      ...notification({ operationId: 'budgetReviewPeriodGet', pathParams: { id } }),
      params: { year: 2025, departmentId: id }
    }
    expect(notificationTarget(item, 'manager')).toEqual({
      tab: 'annual-budget',
      params: {
        budgetView: 'reviews',
        reviewId: id,
        year: '2025',
        departmentId: id
      }
    })
    expect(
      notificationTarget(notification({ operationId: 'budgetAdjustmentList', pathParams: {} }), 'manager')
    ).toEqual({ tab: 'annual-budget', params: { budgetView: 'adjustments' } })
    expect(
      notificationTarget(
        notification({ operationId: 'budgetReviewPeriodGet', pathParams: { id: '../bad' } }),
        'manager'
      )
    ).toBeUndefined()
  })
  it('opens the Finance renewal incidents section without offering request-role links', () => {
    const item = notification({ operationId: 'subscriptionDeadlineEventList', pathParams: {} })
    expect(notificationTarget(item, 'finance')).toEqual({ tab: 'saas-cost', params: { catalogView: 'renewals' } })
    expect(notificationTarget(item, 'employee')).toBeUndefined()
    expect(notificationTarget(item, 'manager')).toBeUndefined()
  })
  it('does not link Super Admin notifications to the removed audit view', () => {
    const item = {
      ...notification(null),
      code: 'IT_ADMIN_SELF_EXECUTED',
      subject: { type: 'PROVISIONING_TASK', id }
    } as NotificationListResponseDtoDataItemsItem
    expect(notificationTarget(item, 'super-admin')).toBeUndefined()
    expect(notificationTarget(item, 'it-admin')).toBeUndefined()
  })
  it('allows IT Admin to navigate to policies on policyGet and legacy POLICY_VERSION', () => {
    expect(
      notificationTarget(notification({ operationId: 'policyGet', pathParams: { code: 'POL-01' } }), 'it-admin')
    ).toEqual({ tab: 'policies', params: { policyCode: 'POL-01' } })
    const legacy = {
      id,
      code: 'POLICY_PUBLISHED',
      subject: { type: 'POLICY_VERSION', id },
      params: { policyCode: 'POL-02', versionNumber: 3 },
      createdAt: '',
      readAt: null
    } as unknown as NotificationListResponseDtoDataItemsItem
    expect(notificationTarget(legacy, 'it-admin')).toEqual({
      tab: 'policies',
      params: { policyCode: 'POL-02', version: '3' }
    })
  })
  it('maps W1-W3 operations for super-admin, it-admin and finance', () => {
    expect(notificationTarget(notification({ operationId: 'workspaceGet', pathParams: { id } }), 'it-admin')).toEqual({
      tab: 'workspaces',
      params: { id }
    })
    expect(notificationTarget(notification({ operationId: 'workspaceGet', pathParams: { id } }), 'finance')).toEqual({
      tab: 'saas-cost',
      params: { catalogView: 'workspaces' }
    })
    expect(notificationTarget(notification({ operationId: 'licenseLotGet', pathParams: { id } }), 'it-admin')).toEqual({
      tab: 'shared-stock',
      params: {}
    })
    expect(notificationTarget(notification({ operationId: 'licenseLotGet', pathParams: { id } }), 'finance')).toEqual({
      tab: 'stock-review',
      params: { id: `lot:${id}` }
    })
    expect(notificationTarget(notification({ operationId: 'stockIdleTaskList', pathParams: {} }), 'finance')).toEqual({
      tab: 'stock-review',
      params: { id: 'tasks' }
    })
    expect(
      notificationTarget(notification({ operationId: 'deviceReturnTaskList', pathParams: {} }), 'it-admin')
    ).toEqual({ tab: 'device-collectors', params: { deviceView: 'returns' } })
    expect(
      notificationTarget(notification({ operationId: 'departmentItSubstituteList', pathParams: { id } }), 'super-admin')
    ).toEqual({ tab: 'departments', params: { departmentId: id } })
    expect(
      notificationTarget(notification({ operationId: 'unplacedWorkDesignationList', pathParams: {} }), 'super-admin')
    ).toEqual({ tab: 'departments', params: {} })
    expect(
      notificationTarget(
        notification({ operationId: 'provisioningTaskEvidenceFileList', pathParams: { id } }),
        'super-admin'
      )
    ).toBeUndefined()
    expect(
      notificationTarget(
        notification({ operationId: 'provisioningTaskEvidenceFileList', pathParams: { id } }),
        'it-admin'
      )
    ).toEqual({ tab: 'provisioning', params: { id, queue: 'tasks' } })
  })
  it('routes BUDGET_NEXT_YEAR_MISSING when subject is null', () => {
    const item = {
      ...notification(null),
      code: 'BUDGET_NEXT_YEAR_MISSING',
      subject: null,
      params: { year: 2027, costCenterCount: 2 }
    } as unknown as NotificationListResponseDtoDataItemsItem
    expect(notificationTarget(item, 'manager')).toEqual({ tab: 'annual-budget', params: { year: '2027' } })
    expect(notificationTarget(item, 'finance')).toEqual({ tab: 'budget-cycles', params: { id: '2027' } })
    expect(notificationTarget(item, 'spending-approver')).toEqual({
      tab: 'annual-budget',
      params: { id: 'cycle:2027' }
    })
  })
})
