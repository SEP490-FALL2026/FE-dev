export const IT_ADMIN_TAB_KEYS = [
  'overview',
  'provisioning',
  'shared-stock',
  'purchase-documents',
  'purchase-invoices',
  'personal-requests',
  'personal-software-request',
  'usage-import',
  'device-collectors',
  'license-optimization',
  'shadow-it',
  'reconciliation',
  'dept-catalog',
  'workspaces',
  'department-software',
  'offboarding',
  'transfers',
  'saas-issues',
  'identities',
  'renewals',
  'policies'
] as const
export type ItAdminTabKey = (typeof IT_ADMIN_TAB_KEYS)[number]
