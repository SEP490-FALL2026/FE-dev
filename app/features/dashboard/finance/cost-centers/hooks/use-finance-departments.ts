import { useBudgetCycleBaseline } from '~/shared/api/generated/operations/budget-cycles'

/**
 * Departments Finance can pick for a new Cost Center. Finance cannot read the department list (Super Admin and
 * IT Admin only), so use the selected budget year's baseline. Its departments carry
 * `costCenterId`, and `null` means the department has no Cost Center yet. The year needs a budget cycle.
 */
export function useFinanceDepartments(year: number) {
  const baseline = useBudgetCycleBaseline(year, undefined, { query: { retry: false, refetchOnMount: 'always' } })
  const departments = (baseline.data?.data?.departments ?? []).filter((department) => department.costCenterId === null)
  return {
    isPending: baseline.isPending,
    /** The year has no budget cycle (or the baseline cannot be read), so there is nothing to pick from. */
    noCycle: baseline.isError,
    departments
  }
}
