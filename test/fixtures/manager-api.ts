import type {
  AccessRequestResponseDtoDataRequest,
  QueueResponseDtoDataItemsItem,
  ProposalResponseDtoDataProposal
} from '~/shared/api/generated/model'
import { accessRequest, employeeProfile, person, planId, requestId, employeeId, pricing } from './employee-api'
import type { BudgetAttachmentMinePageResponseDtoDataItemsItem } from '~/shared/api/generated/model/budgets/budgetAttachmentMinePageResponseDtoDataItemsItem'

export const managerProposalFile: BudgetAttachmentMinePageResponseDtoDataItemsItem = {
  id: requestId,
  target: 'PROPOSAL',
  status: 'UPLOADED',
  fileName: 'BM-10.xlsx',
  contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  sizeBytes: 100,
  versionId: null,
  createdAt: '2026-11-01T00:00:00Z',
  expiresAt: '2099-01-01T00:00:00Z'
}

export const managerId = '55555555-5555-4555-8555-555555555555'
export const managerProfile = {
  ...employeeProfile,
  employee: { ...employeeProfile.employee, id: managerId, fullName: 'Test Manager' },
  roles: ['MANAGER'],
  managerScope: { departmentId: employeeId, departmentCode: 'ENG', departmentName: 'Engineering' }
}
export const managerRequest: AccessRequestResponseDtoDataRequest = {
  ...accessRequest,
  needStep: { ...accessRequest.needStep, assignee: { ...person, employeeId: managerId, fullName: 'Test Manager' } }
}
export const queueItem: QueueResponseDtoDataItemsItem = {
  ticketRef: null,
  replyNoteRequired: false,
  requestId,
  plan: { planId, planName: 'Standard', applicationName: 'Test Software' },
  softwareName: null,
  requester: person,
  beneficiary: person,
  lineCount: 1,
  amount: pricing.amount,
  budgetYear: 2026,
  stage: 'NOT_SUBMITTED',
  blockedReasons: [],
  budgetOutcome: 'WITHIN_BASE',
  overBy: null,
  reserveDraw: null,
  reserveDrawCap: null,
  readyToSubmit: true,
  updatedAt: '2026-10-31T03:00:00Z',
  queuedAt: null,
  waitedWorkingDays: 0,
  overdue: false,
  reminders: 0
}
export const proposal: ProposalResponseDtoDataProposal = {
  id: requestId,
  costCenter: { id: employeeId, code: 'ENG', name: 'Engineering' },
  year: 2027,
  state: 'SUBMITTED',
  previousProposalId: null,
  successorOfProposalId: null,
  successorProposalId: null,
  total: pricing.amount,
  requestedAmount: pricing.amount,
  formLines: null,
  note: null,
  submittedBy: { ...person, employeeId: managerId },
  submittedAt: '2026-10-31T03:00:00Z',
  returned: null,
  withdrawnAt: null,
  succeededAt: null,
  closedAt: null
}
