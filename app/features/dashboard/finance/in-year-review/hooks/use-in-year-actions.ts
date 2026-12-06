import {
  getBudgetReviewPeriodListQueryKey,
  useBudgetReviewPeriodClose
} from '~/shared/api/generated/operations/budget-review-periods'
import { getBudgetReviewFiguresGetQueryKey } from '~/shared/api/generated/operations/budget-review-figures'
import { useFinanceFeedback } from '../../shared/hooks/use-finance-feedback'
import { getBudgetAdjustmentListQueryKey } from '~/shared/api/generated/operations/budget-adjustments'
import { getBudgetAdjustmentRequestListQueryKey } from '~/shared/api/generated/operations/budget-adjustment-requests'
import { getBudgetSummaryQueryKey, getBudgetTableQueryKey } from '~/shared/api/generated/operations/budgets'
import {
  getBudgetCycleGetQueryKey,
  getBudgetCycleListQueryKey,
  getBudgetCyclePackageQueryKey
} from '~/shared/api/generated/operations/budget-cycles'

export function useTransferFeedback(year: number, onSuccess: () => void) {
  return useFinanceFeedback(
    [
      getBudgetAdjustmentListQueryKey(),
      getBudgetAdjustmentRequestListQueryKey(),
      getBudgetCycleGetQueryKey(year),
      getBudgetCycleListQueryKey(),
      getBudgetCyclePackageQueryKey(year),
      getBudgetReviewFiguresGetQueryKey(),
      getBudgetTableQueryKey(),
      getBudgetSummaryQueryKey()
    ],
    onSuccess
  )
}

export function useCloseReviewPeriod(onClosed: (periodId: string) => void) {
  const feedback = useFinanceFeedback([getBudgetReviewPeriodListQueryKey(), getBudgetReviewFiguresGetQueryKey()])
  return useBudgetReviewPeriodClose({
    mutation: {
      ...feedback,
      onSuccess: async (response) => {
        await feedback.onSuccess(response)
        const id = response.data?.id
        if (id) onClosed(id)
      }
    }
  })
}
