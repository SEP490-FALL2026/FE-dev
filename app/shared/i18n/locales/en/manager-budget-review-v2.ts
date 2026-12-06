export const managerBudgetReviewV2 = {
  currentTitle: 'Current budget indicators',
  currentHint:
    'Calculated when loaded, independently of the quarterly snapshot. Indicators warn; request budget checks still apply.',
  yearUnavailable: 'Current indicators are unavailable for this fiscal year.',
  noFigures: 'This department has no effective budget figures for the selected year.',
  asOf: 'Calculated on {{date}} · through month {{month}}',
  figures: {
    base: 'Effective base',
    reserve: 'Reserve',
    spent: 'Spent through the month',
    committed: 'Committed',
    pendingSpend: 'Pending spend',
    remaining: 'Remaining',
    forecast: 'Year-end forecast (estimate)'
  },
  awaitingIssue: 'Awaiting issuance',
  issued: 'Issued',
  awaitingIssueHint:
    'The spending approver has approved this version. Finance must issue it before it becomes the department budget; until then requests may remain blocked for lack of an effective budget.',
  requestsTitle: 'Budget transfer requests',
  requestHint:
    'Ask for funds or offer unused funds and follow Finance’s answer. A request does not change your effective budget.',
  askTitle: 'Request additional budget',
  askHint: 'Finance chooses the source cost center and the amount to transfer.',
  giveTitle: 'Offer unused budget',
  giveHint:
    'Propose a transfer to another cost center. Finance decides the recipient and the amount actually transferred.',
  recipient: 'Recipient cost center ID',
  recipientPlaceholder: 'Enter the official cost center ID',
  recipientHint: 'Use the recipient’s UUID supplied by Finance. Department codes and names cannot be used here.',
  recipientInvalid: 'Enter a valid recipient cost center ID different from your own.',
  cycleNotLocked: 'Transfer requests are available after the budget cycle has been locked.',
  openExists: 'This cost center already has a request awaiting Finance. Wait for its answer before sending another.',
  reasonPlaceholder: 'Explain the additional need and the amount requested.',
  notEffective:
    'Sending this request does not change the budget. Finance must perform a transfer or decline the request.',
  send: 'Send budget request',
  amountPositive: 'Enter a valid amount greater than zero.',
  answer: 'Finance’s answer',
  awaitingAnswer: 'Awaiting Finance',
  transferred: 'Finance has performed a transfer. Check the effective budget for the actual amount.',
  directions: { ASK: 'Request additional funds', GIVE: 'Offer unused funds' },
  requestStates: { SUBMITTED: 'Awaiting Finance', TRANSFERRED: 'Transfer completed', DECLINED: 'Declined' },
  errors: {
    budgetRequestOpenExists: 'A request is already awaiting Finance for this cost center and year.',
    budgetRequestNotHead: 'You no longer manage this cost center. Reload your department scope.',
    budgetVersionInFlight: 'This cost center has a budget version still in progress or awaiting issuance.',
    budgetInPreparation: 'A budget proposal is still being prepared for this cost center.',
    budgetCycleNotLocked: 'The budget cycle must be locked before a transfer can be requested.',
    budgetYearEnded: 'This fiscal year has ended. Choose the current or a future year.',
    budgetNoBudget: 'An effective budget is required to offer funds to another cost center.'
  }
} as const
