export const managerOverviewBudget = {
  title: 'Department budget',
  description: 'Current budget for the department you manage in {{year}}.',
  costCenter: 'Cost center: {{code}} · {{name}}',
  noDepartment: 'Your current managed department could not be identified.',
  noCostCenter: 'Your department has no cost center. Contact an administrator to check.',
  unavailable: 'No budget data matches your department’s cost center.',
  noBudget: 'Your department’s cost center has no active budget for this year.',
  allocated: 'Approved budget',
  effective: 'Effective budget',
  adjustment: 'Approved adjustments (net)',
  structure: 'Budget composition',
  usage: 'Budget activity',
  base: 'Base budget',
  reserve: 'Reserve',
  spent: 'Spent',
  committed: 'Committed',
  pending: 'Pending spending decision',
  pendingYearNote:
    'From January 1, requests still awaiting spend approval from the previous year count toward the current year at their last budget check amount; this may be lower than the full-year cost after repricing.',
  runningUncommitted: 'Running uncommitted cost',
  remaining: 'Remaining, including reserve',
  notAvailable: 'Not available',
  available: 'Budget remaining',
  lessThan: '< {{percent}}',
  noRatio: 'Ratio unavailable',
  overBudget: 'Over budget',
  usageNote:
    'Shares use the effective budget. Remaining funds exclude spent, committed, pending and running uncommitted amounts.',
  overBudgetNote:
    'Spent, committed, pending and running uncommitted amounts exceed the effective budget. A negative balance shows the shortfall.',
  incomparable:
    'Shares are unavailable because figures are missing, use different currencies or do not match the budget total.'
} as const
