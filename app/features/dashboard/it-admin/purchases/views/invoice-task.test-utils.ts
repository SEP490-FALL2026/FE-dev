import type { InvoiceTaskResponseDtoData } from '~/shared/api/generated/model/invoice-tasks/invoiceTaskResponseDtoData'

export const taskPagination = { page: 1, pageSize: 20, totalItems: 41, totalPages: 3 }
export const taskId = '3f6c2a1e-7b4d-4c8e-9a21-000000000301'
export const invoiceTask: NonNullable<InvoiceTaskResponseDtoData> = {
  id: taskId,
  source: 'SUBSCRIPTION',
  subject: {
    kind: 'SUBSCRIPTION',
    id: 'subscription-1',
    planId: 'plan-1',
    planName: 'Team plan',
    applicationName: 'Task app',
    logoUrl: null
  },
  paymentDate: '2026-12-01',
  servicePeriodMonth: '2026-12',
  dueOn: '2026-12-07',
  overdue: false,
  state: 'OPEN',
  closedReason: null,
  closedAt: null,
  assignee: { employeeId: 'it-1', fullName: 'Assigned IT' },
  submitHint: { link: { subscriptionId: 'subscription-1' }, servicePeriodMonth: '2026-12' },
  createdAt: '2026-12-01T00:00:00Z'
}

export function taskFor(source: 'REQUEST' | 'SUBSCRIPTION' | 'LICENSE_LOT') {
  const subjectId = source === 'REQUEST' ? 'request-1' : source === 'LICENSE_LOT' ? 'lot-1' : 'subscription-1'
  const link =
    source === 'REQUEST'
      ? { requestId: subjectId }
      : source === 'LICENSE_LOT'
        ? { licenseLotId: subjectId }
        : { subscriptionId: subjectId }
  return {
    ...invoiceTask,
    source,
    subject: { ...invoiceTask.subject, kind: source, id: subjectId },
    submitHint: { link, servicePeriodMonth: '2026-12' }
  }
}
