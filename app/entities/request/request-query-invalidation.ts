import { matchQuery, type QueryClient, type QueryKey } from '@tanstack/react-query'

/** A Request and its ticket share decisions, queues, history and financial checks. */
export function isRequestWorkflowKey(queryKey: readonly unknown[]) {
  const path = queryKey[0]
  if (path === 'request-ticket-queue') return true
  // Only the current step holder can fetch analysis. A decision can transfer that right immediately.
  if (typeof path === 'string' && path.endsWith('/decision-analysis')) return false
  return (
    typeof path === 'string' &&
    (/\/api\/v1\/(access-requests|request-tickets|need-decisions|spend-queue|spend-batches|spend-approvals)(\/|$)/.test(
      path
    ) ||
      /\/api\/v1\/(me|departments\/[^/]+)\/access-requests(\/|$)/.test(path))
  )
}

export function isRequestFinancialKey(queryKey: readonly unknown[]) {
  const path = queryKey[0]
  return (
    typeof path === 'string' &&
    /\/api\/v1\/(budgets|budget-commitments|notifications|dashboards\/(employee|manager))(\/|$)/.test(path)
  )
}

/** One invalidation pass prevents duplicate refetches when an explicit key is also a dependency. */
export function invalidateRequestMutation(client: QueryClient, queryKeys: readonly QueryKey[]) {
  const affectsRequests = queryKeys.some(isRequestWorkflowKey)
  return client.invalidateQueries({
    predicate: (query) =>
      queryKeys.some((queryKey) => matchQuery({ queryKey }, query)) ||
      (affectsRequests && (isRequestWorkflowKey(query.queryKey) || isRequestFinancialKey(query.queryKey)))
  })
}
