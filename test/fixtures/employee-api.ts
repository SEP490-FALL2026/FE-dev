import type {
  AccessRequestResponseDtoDataRequest,
  GroupCheckResponseDtoData,
  MeResponseDtoData,
  PreviewResponseDtoDataPreview,
  SaasIssueResponseDtoData
} from '~/shared/api/generated/model'

export const employeeId = '11111111-1111-4111-8111-111111111111'
export const planId = '22222222-2222-4222-8222-222222222222'
export const requestId = '33333333-3333-4333-8333-333333333333'
export const assignmentId = '44444444-4444-4444-8444-444444444444'
export const employeeProfile: NonNullable<MeResponseDtoData> = {
  managerScope: null,
  upcomingUnits: [],
  appUserId: employeeId,
  loginEmail: 'employee@example.test',
  employee: {
    unplaced: false,
    id: employeeId,
    employeeCode: 'EMP-TEST',
    fullName: 'Test Employee',
    department: { code: 'ENG', name: 'Engineering' },
    jobTitle: 'Engineer'
  },
  roles: ['EMPLOYEE'],
  pendingPolicyAcknowledgements: [],
  avatar: null,
  workPhone: null
}
export const plan = { planId, planName: 'Standard', applicationId: planId, applicationName: 'Test Software' }
export const person = { employeeId, employeeCode: 'EMP-TEST', fullName: 'Test Employee' }
export const pricing = {
  status: 'PRICED',
  missingReason: null,
  amount: { amount: '9007199254740993.25', currency: 'USD' },
  unitPrice: { amount: '20', currency: 'USD' },
  billingCycle: 'MONTHLY',
  kind: 'RECURRING',
  months: 3,
  monthlyPrice: { amount: '20', currency: 'USD' },
  nextYearAmount: null
} as const
export const costEstimate: PreviewResponseDtoDataPreview['costEstimate'] = {
  label: 'ESTIMATE',
  basis: 'PROFILE',
  taxGroup: 'T1',
  preTax: pricing.amount,
  tax: { amount: '0', currency: 'USD' },
  deductibleTax: { amount: '0', currency: 'USD' },
  nonDeductibleTax: { amount: '0', currency: 'USD' },
  estimatedCost: pricing.amount,
  totalPayable: pricing.amount
}
const zero = { amount: '0', currency: 'VND' }
export const unpricedCostEstimate: PreviewResponseDtoDataPreview['costEstimate'] = {
  basis: 'NO_PRICE',
  label: 'NO_PRICE',
  taxGroup: null,
  preTax: zero,
  tax: zero,
  deductibleTax: zero,
  nonDeductibleTax: zero,
  estimatedCost: zero,
  totalPayable: zero
}
export const groupCheck: NonNullable<GroupCheckResponseDtoData> = {
  plan: { eligible: true, reason: null },
  tooManyLines: null,
  tooFewLines: null,
  termRefusal: null,
  lines: [{ employeeId, ok: true, reason: null }],
  lineCount: 1,
  hasSpendStep: true,
  pricing,
  amountPerPerson: null
}
export const accessRequest: AccessRequestResponseDtoDataRequest = {
  ticketRef: null,
  latestReply: null,
  limitExemption: null,
  id: requestId,
  type: 'GRANT',
  branch: 'PAID_IN_CATALOG',
  state: 'PENDING',
  routing: { mode: 'VIA_HEAD', oneStepReason: null },
  plan,
  proposal: null,
  department: { id: employeeId, code: 'ENG', name: 'Engineering' },
  costCenter: null,
  requester: person,
  beneficiary: person,
  lineCount: 1,
  businessReason: 'Development work',
  termMonths: 3,
  expectedEndDate: null,
  serviceAccount: null,
  renewal: null,
  planSwitch: null,
  spend: null,
  budgetYear: null,
  pricing,
  policy: { version: 1, hasSpendStep: true, slaWorkingDays: 3 },
  submittedAt: '2026-10-31T03:00:00Z',
  needStep: {
    id: requestId,
    state: 'PENDING',
    assignee: null,
    routingRow: 1,
    waitingReason: null,
    slaWorkingDays: 3,
    createdAt: '2026-10-31T03:00:00Z',
    assignedAt: null,
    decidedAt: null
  },
  needDecision: null,
  withdrawal: null,
  cancellation: null,
  cost: null
}
export const requestPreview: PreviewResponseDtoDataPreview = {
  priceSource: null,
  limitExemption: null,
  termMonths: 6,
  termRefusal: null,
  annualVendorAmount: null,
  limits: {
    openNewCount: 0,
    openNewMax: 3,
    resetsOn: '2026-11-23',
    refusal: null,
    openRequestId: null
  },
  blockedBy: null,
  plan,
  branch: 'PAID_IN_CATALOG',
  department: { id: employeeId, code: 'ENG', name: 'Engineering' },
  costCenter: null,
  existingAccess: null,
  otherPlansHeld: [],
  canSubmit: true,
  budgetYear: null,
  pricing,
  costEstimate,
  spendSubmission: 'ALLOWED',
  chain: [],
  totalExpectedWorkingDays: 3,
  cost: null
}
export const softwareIssue: NonNullable<SaasIssueResponseDtoData> = {
  id: requestId,
  code: 'ISSUE-TEST',
  title: 'Cannot sign in',
  department: { id: employeeId, name: 'Engineering' },
  state: 'WAITING_REPORTER',
  category: 'NO_ACCESS',
  impact: 'UNUSABLE',
  assignmentId,
  plan: { ...plan, logoUrl: null },
  reporter: person,
  assignedItAdmin: { employeeId, fullName: 'IT Admin', employeeCode: 'IT-TEST' },
  responseDueOn: '2026-11-02',
  overdue: false,
  createdAt: '2026-10-31T03:00:00Z',
  updatedAt: '2026-10-31T03:00:00Z',
  occurredAt: '2026-10-31T02:00:00Z',
  description: 'Cannot sign in',
  grantTaskId: null,
  assignedByFallback: false,
  resolution: null,
  vendorTicketRef: null,
  linkedWork: { grantTaskId: null, discrepancyId: null, returnId: null, requestId: null },
  duplicateOf: null,
  duplicateReason: null,
  resolvedAt: null,
  reopenUntil: null,
  closedAt: null,
  reopenCount: 0
}
export function pageResponse(items: unknown[] = [], page = 1, totalPages = 1) {
  return {
    success: true,
    message: 'TEST.LISTED',
    data: { items, pagination: { page, pageSize: 20, totalItems: items.length, totalPages } }
  }
}
