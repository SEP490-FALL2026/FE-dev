export type PersonnelFormRoute = { action: 'create' } | { action: 'update'; employeeId: string }

export const personnelSections = ['employees', 'imports', 'leaves', 'offboarding', 'notices'] as const
export type PersonnelSection = (typeof personnelSections)[number]

export function personnelSection(value: string | null) {
  return personnelSections.find((section) => section === value)
}
