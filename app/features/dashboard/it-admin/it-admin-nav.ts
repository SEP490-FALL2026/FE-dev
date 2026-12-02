import {
  CalendarClock,
  ArrowRightLeft,
  FileText,
  Laptop,
  Layers,
  LayoutDashboard,
  MessageSquare,
  PackageCheck,
  ScrollText,
  Warehouse,
  ShieldAlert,
  Sparkles,
  UploadCloud,
  UserMinus,
  type LucideIcon
} from 'lucide-react'
import { IT_ADMIN_TAB_KEYS, type ItAdminTabKey } from './enums'
export { IT_ADMIN_TAB_KEYS, type ItAdminTabKey }
export function isValidItAdminTab(value: unknown): value is ItAdminTabKey {
  return typeof value === 'string' && IT_ADMIN_TAB_KEYS.some((key) => key === value)
}
export type ItAdminSubMenuItem = {
  icon: LucideIcon
  key: ItAdminTabKey
  translationKey:
    | 'provisioning'
    | 'sharedStock'
    | 'purchaseDocuments'
    | 'purchaseInvoices'
    | 'usageImport'
    | 'deviceCollectors'
    | 'licenseOptimization'
    | 'shadowIt'
    | 'reconciliation'
    | 'offboarding'
    | 'transfers'
    | 'saasIssues'
    | 'identities'
    | 'renewals'
    | 'catalogPlans'
    | 'departmentSoftware'
    | 'workspaces'
    | 'personalRequests'
    | 'personalSoftwareRequest'
}
export type ItAdminMenuItem = {
  children?: readonly ItAdminSubMenuItem[]
  directTabKey?: ItAdminTabKey
  icon: LucideIcon
  key: string
  translationKey: 'overview' | 'licenses' | 'usageSources' | 'optimize' | 'deptCatalog' | 'selfService' | 'policies'
}
export const itAdminMenuItems: readonly ItAdminMenuItem[] = [
  { key: 'overview', directTabKey: 'overview', icon: LayoutDashboard, translationKey: 'overview' },
  {
    key: 'self-service',
    icon: FileText,
    translationKey: 'selfService',
    children: [
      { key: 'personal-requests', icon: FileText, translationKey: 'personalRequests' },
      { key: 'personal-software-request', icon: FileText, translationKey: 'personalSoftwareRequest' }
    ]
  },
  {
    key: 'licenses',
    icon: PackageCheck,
    translationKey: 'licenses',
    children: [
      { key: 'provisioning', icon: PackageCheck, translationKey: 'provisioning' },
      { key: 'shared-stock', icon: Warehouse, translationKey: 'sharedStock' },
      { key: 'offboarding', icon: UserMinus, translationKey: 'offboarding' },
      { key: 'transfers', icon: ArrowRightLeft, translationKey: 'transfers' },
      { key: 'saas-issues', icon: MessageSquare, translationKey: 'saasIssues' },
      { key: 'purchase-documents', icon: FileText, translationKey: 'purchaseDocuments' },
      { key: 'purchase-invoices', icon: FileText, translationKey: 'purchaseInvoices' },
      { key: 'renewals', icon: CalendarClock, translationKey: 'renewals' }
    ]
  },
  {
    key: 'usage-sources',
    icon: Laptop,
    translationKey: 'usageSources',
    children: [
      { key: 'usage-import', icon: UploadCloud, translationKey: 'usageImport' },
      { key: 'device-collectors', icon: Laptop, translationKey: 'deviceCollectors' }
    ]
  },
  {
    key: 'optimize',
    icon: Sparkles,
    translationKey: 'optimize',
    children: [
      { key: 'license-optimization', icon: Sparkles, translationKey: 'licenseOptimization' },
      { key: 'reconciliation', icon: ShieldAlert, translationKey: 'reconciliation' }
    ]
  },
  {
    key: 'software-catalog',
    icon: Layers,
    translationKey: 'deptCatalog',
    children: [
      { key: 'dept-catalog', icon: Layers, translationKey: 'catalogPlans' },
      { key: 'workspaces', icon: Layers, translationKey: 'workspaces' },
      { key: 'department-software', icon: Layers, translationKey: 'departmentSoftware' }
    ]
  },
  { key: 'policies', directTabKey: 'policies', icon: ScrollText, translationKey: 'policies' }
]
export function getParentMenuKey(tab: ItAdminTabKey): string {
  return (
    itAdminMenuItems.find((item) => item.directTabKey === tab || item.children?.some((child) => child.key === tab))
      ?.key ?? 'overview'
  )
}
