import { Activity, BellRing, BookOpen, Building2, Grid2X2, UserCheck } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type SuperAdminTabKey = (typeof navigation)[number]['key']
export type SuperAdminSelectTab = (tab: SuperAdminTabKey, parameters?: Record<string, string>) => void

export interface SuperAdminNavItem {
  badge?: number
  badgeTone?: 'warning' | 'info' | 'neutral'
  icon: LucideIcon
  key: SuperAdminTabKey
  translationKey: SuperAdminTabKey
}

const navigation = [
  {
    icon: Grid2X2,
    key: 'overview',
    translationKey: 'overview'
  },
  {
    icon: Building2,
    key: 'departments',
    translationKey: 'departments'
  },
  {
    icon: UserCheck,
    key: 'personnel',
    translationKey: 'personnel'
  },
  {
    icon: BellRing,
    key: 'reminders',
    translationKey: 'reminders'
  },
  {
    icon: BookOpen,
    key: 'policies',
    translationKey: 'policies'
  },
  { icon: Activity, key: 'operations', translationKey: 'operations' }
] as const

export const superAdminNavItems: readonly SuperAdminNavItem[] = navigation
export const SUPER_ADMIN_TAB_KEYS = navigation.map((item) => item.key)

export function isValidSuperAdminTab(value: string | null): value is SuperAdminTabKey {
  return SUPER_ADMIN_TAB_KEYS.some((key) => key === value)
}

export const SUPER_ADMIN_PATH = '/dashboard/super-admin'
export const NEW_EMPLOYEE_PATH = `${SUPER_ADMIN_PATH}/personnel/new`
export const CORRECT_EMPLOYEE_PATH = `${SUPER_ADMIN_PATH}/personnel/correct`

export function employeeCorrectionPath(employeeId: string) {
  return `${CORRECT_EMPLOYEE_PATH}?${new URLSearchParams({ employeeId })}`
}

export function personnelPath(employeeId?: string) {
  const params = new URLSearchParams({ tab: 'personnel' })
  if (employeeId) params.set('employeeId', employeeId)
  return `${SUPER_ADMIN_PATH}?${params}`
}

export function personnelHandoverParams(workspaceId?: string) {
  const params = new URLSearchParams({ tab: 'personnel', action: 'handover' })
  if (workspaceId) params.set('workspaceId', workspaceId)
  return params
}
