import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'
import { getAccessRequestGetQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { getRequestTicketGetQueryKey } from '~/shared/api/generated/operations/request-tickets/request-ticket-get'
import { getAccessRequestEventListQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-event-list'
import { getSpendQueueListQueryKey } from '~/shared/api/generated/operations/spend-submission/spend-queue-list'
import { getBudgetSummaryQueryKey } from '~/shared/api/generated/operations/budgets/budget-summary'
import { getVendorListQueryKey } from '~/shared/api/generated/operations/vendors/vendor-list'
import { invalidateRequestMutation } from './request-query-invalidation'

it('refreshes a still-fresh ticket after deciding a single request and leaves unrelated catalog data cached', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } })
  const ticketKey = getRequestTicketGetQueryKey('ticket-1')
  const related = [
    ticketKey,
    ['request-ticket-queue', 'ticket-1', 'need'],
    getAccessRequestEventListQueryKey('request-1'),
    getSpendQueueListQueryKey(),
    getBudgetSummaryQueryKey({ year: 2026 })
  ]
  const vendors = getVendorListQueryKey()
  related.forEach((key) => client.setQueryData(key, { state: 'PENDING' }))
  client.setQueryData(vendors, { name: 'Cached vendor' })
  await invalidateRequestMutation(client, [getAccessRequestGetQueryKey('request-1')])
  related.forEach((key) => expect(client.getQueryState(key)?.isInvalidated).toBe(true))
  expect(client.getQueryState(vendors)?.isInvalidated).toBe(false)
  const fetchTicket = vi.fn(async () => ({ state: 'APPROVED' }))
  expect(await client.fetchQuery({ queryKey: ticketKey, queryFn: fetchTicket })).toEqual({ state: 'APPROVED' })
  expect(fetchTicket).toHaveBeenCalledTimes(1)
  client.clear()
})

it('refetches an active request only once when the explicit key overlaps workflow dependencies', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } })
  const key = getAccessRequestGetQueryKey('request-1')
  client.setQueryData(key, { state: 'PENDING' })
  const read = vi.fn(async () => ({ state: 'APPROVED' }))
  const observer = new QueryObserver(client, { queryKey: key, queryFn: read })
  const unsubscribe = observer.subscribe(() => undefined)
  await invalidateRequestMutation(client, [key, getSpendQueueListQueryKey()])
  expect(read).toHaveBeenCalledTimes(1)
  unsubscribe()
  client.clear()
})

it('does not invalidate request tickets for unrelated profile and catalog changes', async () => {
  const client = new QueryClient()
  const key = getRequestTicketGetQueryKey('ticket-1')
  client.setQueryData(key, { state: 'PENDING' })
  await invalidateRequestMutation(client, [getVendorListQueryKey()])
  expect(client.getQueryState(key)?.isInvalidated).toBe(false)
  client.clear()
})
