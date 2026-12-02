import { useQuery } from '@tanstack/react-query'
import { budgetTable, getBudgetTableQueryKey } from '~/shared/api/generated/operations/budgets/budget-table'

/** Request details send the center's ID and code. Both Finance and Spending can read its name from the budget table. */
export function useBudgetCostCenterLabel(
  costCenter: { id: string; code: string } | null | undefined,
  budgetYear: number | null | undefined
) {
  const costCenterId = costCenter?.id
  const params = { year: budgetYear ?? undefined, pageSize: 100 }
  const query = useQuery({
    queryKey: [...getBudgetTableQueryKey(params), 'cost-center-name', costCenterId],
    enabled: Boolean(costCenterId),
    retry: false,
    queryFn: async ({ signal }) => {
      let totalPages = 1
      for (let page = 1; page <= totalPages; page += 1) {
        const { data } = await budgetTable({ ...params, page }, undefined, signal)
        if (!data) return null
        const match = data.items.find((row) => row.costCenter.id === costCenterId)
        if (match) return match.costCenter.name
        totalPages = data.pagination.totalPages
      }
      return null
    }
  })

  return costCenter && query.data ? `${query.data} (${costCenter.code})` : costCenter?.code
}
