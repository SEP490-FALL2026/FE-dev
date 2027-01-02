export const overviewMetrics = {
  title: 'Operational overview',
  display: 'Overview display',
  priority: 'Needs attention',
  all: 'All metrics',
  noPriority: 'No alerts in the reported metrics.',
  shortcuts: 'Shortcuts',
  links: {
    accountCandidates: 'Invite employees',
    congestion: 'View approval queue',
    approverConfiguration: 'View spending approvers'
  },
  asOf: 'As of {{date}}',
  calendarRange: 'Next 10 working days · {{from}} – {{to}}',
  atSource: 'At source',
  unavailable: 'Not available',
  noSource: 'No data source yet',
  reasons: {
    FINANCE_FIGURES_NOT_DELIVERED: 'Financial data is not available',
    USAGE_DATA_NOT_DELIVERED: 'Usage data is not available',
    NO_DATA_SOURCE: 'No data source yet'
  },
  missing: 'Dashboard figures are unavailable',
  review: 'Review {{name}}',
  sections: {
    congestion: 'late or congested approvals',
    backgroundJobs: 'background jobs',
    approverConfiguration: 'spending approvers',
    superAdminRole: 'Super Admin availability',
    departmentsWithoutHead: 'departments without a head',
    departmentsWithoutItAdmin: 'departments without an IT admin',
    accountCandidates: 'account candidates',
    personnelNotices: 'personnel notices',
    workspacesBelowVendorAdminMinimum: 'workspaces short of vendor admins',
    plansBelowVendorAdminMinimum: 'plans short of vendor admins'
  },
  groups: {
    organization: 'Departments and staff',
    access: 'Approvals and access',
    platform: 'Service administration',
    departures: 'Departures',
    transfers: 'Department transfers',
    seatsReturned: 'Shared seats'
  },
  departures: {
    upcoming: 'Upcoming (next 10 working days)',
    awaitingRevocation: 'Awaiting revocation',
    revocationOverdue: 'Revocation overdue',
    closedThisMonth: 'Closed this month',
    itHandoverPending: 'IT handover pending',
    mailboxLockPending: 'Mailbox lock pending'
  },
  transfers: {
    inGrace: 'In grace period',
    graceEndingSoon: 'Grace ending soon',
    revoking: 'Revoking old access',
    revocationFailed: 'Revocation failed'
  },
  seatsReturned: {
    thisMonth: 'Returned this month',
    reusedThisMonth: 'Reused this month'
  }
}
