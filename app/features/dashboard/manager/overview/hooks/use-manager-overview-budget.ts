import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { useDepartmentGet } from '~/shared/api/generated/operations/departments/department-get'
import { useBudgetMine } from '~/shared/api/generated/operations/budgets/budget-mine'
import { isResourceId } from '../../shared/manager-identifiers'

export function useManagerOverviewBudget() {
  const year = new Date().getFullYear()
  const me = useMeGet()
  const departmentId = !me.isError ? (me.data?.data?.managerScope?.departmentId ?? '') : ''
  const department = useDepartmentGet(departmentId, { query: { enabled: isResourceId(departmentId) } })
  const ownDepartment = !department.isError && department.data?.data?.id === departmentId ? department.data.data : null
  const costCenterId = ownDepartment?.costCenter?.id ?? ''
  const enabled = isResourceId(departmentId) && isResourceId(costCenterId)
  const budgetQuery = useBudgetMine({ year, costCenterId }, { query: { enabled } })
  const result = enabled && !budgetQuery.isError ? budgetQuery.data?.data?.budget : null
  const budget = result?.costCenter?.id === costCenterId && result.year === year ? result : null

  return { year, me, departmentId, department, ownDepartment, costCenterId, budgetQuery, budget }
}
