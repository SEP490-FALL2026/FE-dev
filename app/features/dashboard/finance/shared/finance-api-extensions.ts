import { budgetSummary, getBudgetSummaryQueryKey as summaryKey } from '~/shared/api/generated/operations/budgets'
import { spendBatchList, getSpendBatchListQueryKey } from '~/shared/api/generated/operations/spend-submission'
import type { BudgetSummaryResponseDtoData } from '~/shared/api/generated/model/budgets'

export type BudgetSummaryTotalsItem = NonNullable<BudgetSummaryResponseDtoData>['totals'][string]
export type SpendBatchListItem = NonNullable<Awaited<ReturnType<typeof spendBatchList>>['data']>['items'][number]
export type SpendBatchListParams = NonNullable<Parameters<typeof spendBatchList>[0]>
export const getBudgetSummary = (year: number, signal?: AbortSignal) => budgetSummary({ year }, undefined, signal)
export const getBudgetSummaryQueryKey = (year?: number) => summaryKey(year === undefined ? undefined : { year })
export const getSpendBatchList = (params?: SpendBatchListParams, signal?: AbortSignal) =>
  spendBatchList(params, undefined, signal)
export { getSpendBatchListQueryKey }
