import type { OnboardingChecklistResponseDtoDataStepsItem } from '~/shared/api/generated/model/onboarding'
import { SETUP_STATUS } from './enums/setup-status'
import type { SetupWarning } from './enums/setup-warning'

export type { SetupWarning } from './enums/setup-warning'

export type SetupStep = OnboardingChecklistResponseDtoDataStepsItem
export interface DepartmentIssue {
  code: string
  name: string
  warnings: SetupWarning['code'][]
}

export function groupDepartmentIssues(steps: SetupStep[]): DepartmentIssue[] {
  const departments = new Map<string, DepartmentIssue>()
  for (const warning of steps.flatMap((step) => ('warnings' in step ? (step.warnings ?? []) : []))) {
    const department = departments.get(warning.departmentCode) ?? {
      code: warning.departmentCode,
      name: warning.departmentName,
      warnings: []
    }
    if (!department.warnings.includes(warning.code)) department.warnings.push(warning.code)
    departments.set(department.code, department)
  }
  return [...departments.values()]
}

export function setupProgress(steps: SetupStep[]) {
  const supported = steps.filter(
    (step) =>
      step.status === SETUP_STATUS.DONE ||
      step.status === SETUP_STATUS.INCOMPLETE ||
      step.status === SETUP_STATUS.BLOCKED
  )
  const complete = supported.filter((step) => step.status === SETUP_STATUS.DONE).length
  return {
    complete,
    total: supported.length,
    percent: supported.length ? Math.round((complete / supported.length) * 100) : null
  }
}

export function organizationFacts(steps: SetupStep[]) {
  const organization = steps.find((step) => step.step === 1)
  const facts = organization && 'facts' in organization ? organization.facts : undefined
  return facts && 'activeDepartments' in facts ? facts : undefined
}
