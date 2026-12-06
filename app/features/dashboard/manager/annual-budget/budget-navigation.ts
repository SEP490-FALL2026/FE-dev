export const budgetViews = ['annual', 'reviews', 'requests', 'charges', 'adjustments', 'commitments'] as const
export type BudgetView = (typeof budgetViews)[number]
export function budgetView(value: string | null): BudgetView {
  return budgetViews.find((view) => view === value) ?? 'annual'
}

/** Details and pagination belong to the selected year and department. */
export function resetBudgetDetails(params: URLSearchParams) {
  for (const key of [
    'page',
    'proposalId',
    'versionId',
    'versionPage',
    'versionFilePage',
    'reviewId',
    'reviewPage',
    'reviewLinePage',
    'chargePage',
    'adjustmentPage',
    'commitmentPage',
    'budgetRequestPage',
    'budgetRequestState'
  ])
    params.delete(key)
  return params
}
