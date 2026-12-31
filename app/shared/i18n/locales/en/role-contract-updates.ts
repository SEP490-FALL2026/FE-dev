export const budgetCostLabels = { unavailable: 'Not available' }

export const deviceSoftware = {
  title: 'Software on my devices',
  hint: 'Software installed on company devices you currently hold. Contact IT to change these installations.',
  empty: 'No software is recorded on your current devices.',
  device: 'Device',
  activatedOn: 'Activated on'
}

export const catalogW3 = {
  lineCount: 'Lines',
  priceOnLines: 'See prices on each line',
  noK1Subscription: 'K1 rights are recorded for each person and do not have subscriptions.',
  workspaces: 'Workspaces',
  workspace: 'Workspace',
  workingAdmins: 'Working IT administrators',
  flags: 'Workspace warnings',
  noFlags: 'No warnings',
  workspaceFlags: {
    ADMINS_BELOW_MINIMUM: 'Too few working administrators',
    NO_OWNER_EMAIL: 'Owner email missing',
    NO_RESPONSIBLE: 'No responsible IT administrator',
    EMERGENCY_LINE_NOT_CHOSEN: 'Emergency subscription line not selected',
    EMERGENCY_HOLDER_NOT_WORKING: 'Emergency account holder is no longer working'
  },
  lines: 'Subscription lines · open a line to view its seat ledger',
  monthlyPrice: 'Monthly price per seat',
  effectiveOn: 'Effective date',
  delta: 'Seat change',
  reason: 'Reason',
  source: 'Source',
  basis: 'Basis',
  bases: { REQUEST_ITEM: 'Approved request', NONE: 'No request basis' },
  request: 'Request',
  beneficiary: 'Beneficiary',
  recordedBy: 'Recorded by',
  autoRecorded: 'Recorded automatically',
  purchase: 'Purchase reference',
  note: 'Note',
  outOfProcess: 'Outside the process',
  ledgerTitle: 'Seat ledger · {{plan}}',
  closedOn: 'Closed on',
  openLine: 'Open',
  closedReasons: { RENEWED: 'Renewed', ENDED: 'Ended', REMOVED: 'Removed' },
  seatCounting: 'Seat counting',
  minimumTotal: 'Minimum seats for the period',
  invoicedLater: 'Invoiced after service',
  counting: { FIXED: 'Purchased seats', MEMBERS: 'Vendor-counted members' },
  reasons: { INITIAL: 'Opening balance', TOP_UP: 'Seat purchase', RENEWAL: 'Renewal', REDUCE: 'Seat reduction' },
  sources: {
    GRANT: 'Provisioning',
    ADJUSTMENT: 'Renewal adjustment',
    VENDOR_RECORD: 'Vendor record',
    MEMBER: 'Membership'
  },
  kpiTitle: 'KPI-4 · missed seat adjustments',
  month: 'Month',
  seatMonths: 'Missed seat-months',
  missedCost: 'Missed adjustment cost'
}
