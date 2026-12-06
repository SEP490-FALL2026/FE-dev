import { describe, expect, it } from 'vitest'
import { groupDepartmentIssues, organizationFacts, setupProgress, type SetupStep } from './overview-model'

const usageStep: SetupStep = {
  step: 5,
  key: 'USAGE',
  status: 'INCOMPLETE',
  reasons: ['NO_USAGE_YET']
}

describe('onboarding checklist contract', () => {
  it('includes the live usage stage in progress without requiring facts or warnings', () => {
    expect(setupProgress([{ step: 1, key: 'ORGANIZATION', status: 'DONE', reasons: [] }, usageStep])).toEqual({
      complete: 1,
      total: 2,
      percent: 50
    })
  })

  it('groups department warnings while accepting the usage stage without warnings', () => {
    const warning = { code: 'MISSING_HEAD', departmentCode: 'OPS', departmentName: 'Operations' } as const
    expect(
      groupDepartmentIssues([
        usageStep,
        { step: 1, key: 'ORGANIZATION', status: 'INCOMPLETE', reasons: [], warnings: [warning, warning] }
      ])
    ).toEqual([{ code: 'OPS', name: 'Operations', warnings: ['MISSING_HEAD'] }])
  })

  it('reads organization facts without assuming every checklist stage has facts', () => {
    const facts = { activeDepartments: 3, activeEmployees: 5, departmentsWithoutCostCenter: 0, latestImport: null }
    expect(organizationFacts([usageStep])).toBeUndefined()
    expect(
      organizationFacts([usageStep, { step: 1, key: 'ORGANIZATION', status: 'DONE', reasons: [], facts }])
    ).toEqual(facts)
  })
})
