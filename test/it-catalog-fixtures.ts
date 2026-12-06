import type {
  SubscriptionResponseDtoData,
  SubscriptionResponseDtoDataLinesItem
} from '~/shared/api/generated/model/subscriptions'
import type { WorkspaceDetailResponseDtoData } from '~/shared/api/generated/model/workspaces'
import type { PlanDetailResponseDtoData } from '~/shared/api/generated/model/plans'

export const catalogSubscriptionId = '11111111-1111-4111-8111-111111111111'
export const catalogLine: SubscriptionResponseDtoDataLinesItem = {
  id: 'line-standard',
  plan: { id: 'plan-standard', name: 'Standard' },
  monthlyUnitPrice: { amount: '500000', currency: 'VND' },
  minimumSeats: null,
  seatsToday: 10,
  assignedToday: 3,
  freeToday: 7,
  closedOn: null,
  closedReason: null,
  updatedAt: '2026-12-05T02:00:00.000Z'
}
export const catalogWorkspace: NonNullable<WorkspaceDetailResponseDtoData> = {
  id: 'workspace-team',
  name: 'Company Team',
  vendor: { id: 'vendor-team', name: 'Vendor Team' },
  adminCount: 2,
  workingAdminCount: 2,
  flags: [],
  subscriptionCount: 1,
  responsibleItAdmin: { employeeId: 'actor', name: 'IT Owner' },
  admins: [],
  primaryOwner: null,
  ownerAccountEmail: 'owner@example.test',
  ownerLimit: null,
  adminLimit: null,
  ownerTransferProcedure: null,
  emergencyAccount: null,
  adminNote: null,
  updatedAt: catalogLine.updatedAt
}
export const catalogSubscription: NonNullable<SubscriptionResponseDtoData> = {
  id: catalogSubscriptionId,
  planId: 'plan-standard',
  planName: 'Standard',
  applicationId: 'application-team',
  applicationName: 'Team App',
  logoUrl: null,
  vendor: catalogWorkspace.vendor,
  kind: 'TERM',
  status: 'ACTIVE',
  missingFinancialData: false,
  missing: [],
  purchasedQuantity: 10,
  unitPrice: null,
  monthlyUnitPrice: null,
  originalPrice: null,
  billingCycle: 'MONTHLY',
  commitmentTermMonths: 12,
  startDate: '2026-12-01',
  endDate: null,
  renewalDate: '2027-12-01',
  noticePeriodDays: null,
  autoRenew: false,
  allowsMidTermReduction: false,
  responsibleItAdminEmployeeId: 'actor',
  responsibleItAdmin: { employeeId: 'actor', employeeCode: 'IT-01', fullName: 'IT Owner' },
  vendorMinimumSeats: null,
  workspace: { id: catalogWorkspace.id, name: catalogWorkspace.name },
  seatCounting: 'FIXED',
  minimumSeatsTotal: null,
  invoicedLater: false,
  isPrimaryForPlan: false,
  expiry: null,
  daysLeft: null,
  deadlineKind: null,
  seats: { purchased: 10, assigned: 3, free: 7, inRevocation: 0 },
  noticeDeadline: { value: null, source: 'MISSING' },
  alerts: { baseDate: null, dates: [] },
  warnings: [],
  mergeCandidateIds: [],
  vendorAdmins: [],
  ownerAccountEmail: null,
  adminNote: null,
  vendorAdminsBelowMinimum: false,
  ownerAccountEmailMissing: false,
  taxProfile: { status: 'MISSING', group: null },
  taxEstimate: {
    basis: 'NO_PRICE',
    label: 'NO_PRICE',
    group: null,
    taxAmount: '0',
    deductibleTaxAmount: '0',
    nonDeductibleTaxAmount: '0',
    estimatedCost: '0'
  },
  createdAt: catalogLine.updatedAt,
  updatedAt: catalogLine.updatedAt,
  lines: [catalogLine, { ...catalogLine, id: 'line-premium', plan: { id: 'plan-premium', name: 'Premium' } }]
}

export const catalogPlan: NonNullable<PlanDetailResponseDtoData> = {
  id: 'plan-standard',
  applicationId: 'application-team',
  applicationName: 'Team App',
  applicationLogoUrl: null,
  name: 'Standard',
  provisioningType: 'K2' as const,
  keyBinding: null,
  pricingModel: 'PER_SEAT',
  controlLevel: 'FULL',
  dataLossOnRemoval: false,
  sharingPolicy: 'NOT_ALLOWED',
  hasAdminConsole: true,
  referencePrice: { amount: '500000', currency: 'VND' },
  referenceCommitmentMonths: 12,
  seatTracking: 'APPLICABLE',
  createdAt: catalogLine.updatedAt,
  updatedAt: catalogLine.updatedAt,
  revocationNote: null,
  workspaceProfile: null
}
export function catalogPage<T>(items: T[], page = 1, totalItems = items.length, pageSize = 20) {
  return { data: { items, pagination: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) } } }
}
