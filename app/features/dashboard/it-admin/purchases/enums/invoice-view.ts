export const InvoiceView = {
  HISTORY: 'history',
  TASKS: 'tasks',
  MISSING: 'missing',
  NEW: 'new',
  DISCREPANCIES: 'discrepancies'
} as const

export type InvoiceView = (typeof InvoiceView)[keyof typeof InvoiceView]
