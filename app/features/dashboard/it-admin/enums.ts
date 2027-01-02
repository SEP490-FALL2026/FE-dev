export const IT_ADMIN_TAB_KEYS = [
  'overview',
  'provisioning',
  'shared-stock',
  'stock-review',
  'purchase-documents',
  'purchase-invoices',
  'reconciliation',
  'personal-requests',
  'personal-software-request',
  'usage-import',
  'device-collectors',
  'license-optimization',
  'shadow-it',
  'dept-catalog',
  'workspaces',
  'department-software',
  'offboarding',
  'transfers',
  'saas-issues',
  'identities',
  'renewals'
] as const
export type ItAdminTabKey = (typeof IT_ADMIN_TAB_KEYS)[number]
