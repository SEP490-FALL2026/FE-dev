export const financeRequests = {
  all: 'All',
  back: 'Back',
  none: '—',
  yes: 'Yes',
  no: 'No',
  ui: {
    listSection: 'Requests with approved spend',
    resultCount: '{{count}} results',
    fromPlaceholder: 'Choose a start date, for example 11/01/2026',
    toPlaceholder: 'Choose an end date, for example 11/30/2026',
    departmentPlaceholder: 'Choose a department (type a name to search)',
    empty: 'No request with approved spend matches these filters.'
  },
  title: 'Request monitor',
  description: 'Requests whose spend was approved, so a commitment was made (read only).',
  software: 'Software',
  plan: 'Plan',
  department: 'Department',
  costCenter: 'Cost center',
  requester: 'Requester',
  beneficiary: 'Beneficiary',
  termMonths: 'Term (months)',
  budgetYear: 'Budget year',
  submittedAt: 'Submitted',
  reserveUsed: 'Uses reserve',
  stateLabel: 'State',
  from: 'Sent from',
  to: 'Sent until',
  dateRangeInvalid: 'The start date must be on or before the end date.',
  groupLines: '{{count}} people (group request)',
  longTerm: 'Long-term use',
  oneTime: 'One-time purchase (licence for good)',
  view: {
    label: 'Progress',
    open: 'Open',
    ended: 'Ended'
  },
  type: {
    label: 'Type',
    GRANT: 'Access',
    SERVICE_ACCOUNT: 'Service account',
    RENEWAL: 'Renewal',
    GROUP_GRANT: 'Group access'
  },
  state: {
    PENDING: 'Pending',
    WAITING_CONTROLLED: 'Waiting (controlled)',
    AWAITING_EXECUTION: 'Approved, awaiting execution',
    AWAITING_IT_ASSESSMENT: 'Awaiting IT assessment',
    AWAITING_SPEND_SUBMISSION: 'Awaiting spend submission',
    AWAITING_SPEND_DECISION: 'Awaiting spend decision',
    AWAITING_REQUESTER_REVISION: 'Awaiting requester revision',
    REJECTED: 'Rejected',
    IT_REJECTED: 'Rejected by IT',
    EXECUTING: 'Executing',
    COMPLETED: 'Completed',
    FAILED: 'Failed',
    AWAITING_IT_CLOSE: 'Awaiting IT close',
    WITHDRAWN: 'Withdrawn',
    CANCELLED: 'Cancelled'
  },
  detail: {
    title: 'Request',
    summary: 'Summary',
    info: 'Request details',
    pricing: 'Request pricing',
    requestQuantity: 'Number of users requested',
    unitPrice: 'Unit price on request',
    noUnitPrice: 'No unit price recorded',
    pricePerCycle: {
      MONTHLY: '{{price}} / month',
      QUARTERLY: '{{price}} / quarter',
      ANNUAL: '{{price}} / year'
    },
    annualPreTaxCost: 'Pre-tax cost for {{year}}',
    reason: 'Reason of the requester',
    term: 'Time of use',
    months: '{{count}} months',
    vendorChargeUntilRenewal: 'Vendor charge until renewal',
    vendorChargeUntilDate: '{{amount}} until {{until}} ({{mode}})',
    vendorChargeTierStep: '{{seats}} seats per step',
    vendorChargeModes: {
      ONE_OFF: 'One-off',
      MONTHLY: 'Monthly'
    }
  },
  check: {
    nextYearCeilingRemaining: 'Next-year ceiling remaining after this request · {{amount}}',
    nextYearCeilingWarning: 'The amount for {{year}} exceeds the annual ceiling.',
    title: 'Budget check',
    none: 'No budget check was recorded for this Request.',
    notReviewed: 'This Request has not been budget-checked yet (not submitted in a batch).',
    outcome: 'Outcome',
    bindingTotal: 'Amount checked',
    overBy: 'Over by',
    notOver: 'Not over',
    nextYear: 'Next year {{year}}: {{remaining}} left, {{after}} after this Request.',
    nextYearNoBudget: 'The {{year}} budget has not been issued, so the remaining amount cannot be calculated yet.',
    nextYearUnavailable: 'figures unavailable',
    year: 'Year',
    cost: 'Cost',
    effectiveBudget: 'Effective budget',
    held: 'Held',
    remaining: 'Remaining',
    code: 'Result',
    outcomes: {
      WITHIN_BASE: 'Within the base budget',
      USES_RESERVE: 'Uses the reserve',
      BLOCKED: 'Blocked'
    },
    reasons: {
      RESERVE_DRAW_OVER_CAP: 'Reserve draw exceeds the 20% cap.',
      PRICE_EXPIRED: 'The price evidence is out of date.',
      NO_APPROVED_BUDGET: 'There is no approved budget.',
      OVER_RESERVE: 'The cost is over the base budget and the reserve.'
    },
    codes: {
      BUDGET_OK: 'Budget is enough',
      HIGH_VALUE: 'High value',
      INSUFFICIENT_BUDGET: 'Budget is not enough',
      NO_ACTIVE_BUDGET: 'No active budget',
      CLOSED_OR_EXPIRED_BUDGET_PERIOD: 'Budget period closed or expired',
      STALE_COST_EVIDENCE: 'Cost evidence is out of date'
    }
  }
} as const
