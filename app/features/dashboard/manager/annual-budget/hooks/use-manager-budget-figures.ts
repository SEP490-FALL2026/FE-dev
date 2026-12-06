import { useQuery } from '@tanstack/react-query'
import {
  budgetReviewFiguresGet,
  getBudgetReviewFiguresGetQueryKey
} from '~/shared/api/generated/operations/budget-review-figures/budget-review-figures-get'

export function useManagerBudgetFigures(year: number, costCenterId: string) {
  return useQuery({
    queryKey: [...getBudgetReviewFiguresGetQueryKey({ year, pageSize: 100 }), { costCenterId }],
    enabled: year >= 2000 && year <= 2100,
    queryFn: async ({ signal }) => {
      const first = await budgetReviewFiguresGet({ year, page: 1, pageSize: 100 }, undefined, signal)
      if (!first.data || first.data.year !== year) return null
      let line = first.data.items.find((item) => item.costCenter?.id === costCenterId)
      for (let page = 2; !line && page <= first.data.pagination.totalPages; page++) {
        const next = await budgetReviewFiguresGet({ year, page, pageSize: 100 }, undefined, signal)
        if (!next.data || next.data.year !== year) throw new Error('BUDGET_FIGURES_PAGE_UNAVAILABLE')
        line = next.data.items.find((item) => item.costCenter?.id === costCenterId)
      }
      return { asOf: first.data.asOf, asOfMonth: first.data.asOfMonth, line }
    }
  })
}
