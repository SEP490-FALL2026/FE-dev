import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { AdjustmentListResponseDtoDataItemsItem } from '~/shared/api/generated/model/budget-adjustments'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ApprovalInYearView } from './approval-in-year-view'

vi.mock('../../shared/hooks/use-budget-year-options', () => ({
  useBudgetYearOptions: () => ({ options: [{ value: '2026', label: '2026' }], loading: false })
}))
const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const adjustment: AdjustmentListResponseDtoDataItemsItem = {
  id,
  year: 2026,
  kind: 'SUPPLEMENT',
  from: null,
  to: { id, code: 'ENG', name: 'Engineering' },
  amount: { amount: '9007199254740993.25', currency: 'VND' },
  reason: 'Add capacity for approved work',
  transferReason: null,
  state: 'PENDING',
  createdBy: null,
  createdAt: '2026-11-01T00:00:00Z',
  decidedBy: null,
  decidedAt: null,
  decisionReason: null,
  createdVersionId: null,
  adjustmentRequestId: null
}
const calls: URL[] = []
const bodies: unknown[] = []
const clients: QueryClient[] = []
const pageData = (items: unknown[]) => ({
  items,
  pagination: { page: 1, pageSize: 20, totalItems: items.length, totalPages: 1 }
})
const envelope = (data: unknown) =>
  HttpResponse.json({ success: true, message: 'BUDGET.FETCHED', messageText: null, data })
const server = setupServer(
  http.get('*/api/v1/budget-adjustments', ({ request }) => {
    calls.push(new URL(request.url))
    return envelope(pageData([adjustment]))
  }),
  http.get('*/api/v1/budget-review-periods', ({ request }) => {
    calls.push(new URL(request.url))
    return envelope(pageData([]))
  }),
  http.get('*/api/v1/subscription-deadline-events', ({ request }) => {
    calls.push(new URL(request.url))
    return envelope(pageData([]))
  }),
  http.post('*/api/v1/budget-adjustments/:id/decision', async ({ request }) => {
    bodies.push(await request.json())
    return HttpResponse.json({ error: { code: 'BUDGET_ADJUSTMENT.DECISION_RETIRED' } }, { status: 409 })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
beforeEach(async () => {
  calls.length = 0
  bodies.length = 0
  await setAppLanguage('en', false)
})
afterEach(() => {
  server.resetHandlers()
  clients.splice(0).forEach((client) => client.clear())
})
function mount(itemId?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  clients.push(client)
  const onSelectTab = vi.fn()
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ApprovalInYearView itemId={itemId} onSelectTab={onSelectTab} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return { onSelectTab }
}
it('opens the adjustment history by default without filtering to a decision queue', async () => {
  const { onSelectTab } = mount()
  await screen.findAllByText('Engineering')
  expect(calls[0].searchParams.has('state')).toBe(false)
  expect(bodies).toHaveLength(0)
  fireEvent.click(screen.getByRole('button', { name: 'Review periods' }))
  expect(onSelectTab).toHaveBeenCalledWith('in-year', { id: 'section:periods' })
  fireEvent.click(screen.getAllByRole('button', { name: 'View details' })[0])
  expect(onSelectTab).toHaveBeenCalledWith('in-year', { id: `adjustment:${id}` })
})
it.each([
  ['section:periods', '/budget-review-periods'],
  ['section:deadlines', '/subscription-deadline-events']
])('opens the notification destination %s without querying or deciding adjustments', async (itemId, endpoint) => {
  mount(itemId)
  await waitFor(() => expect(calls.some((url) => url.pathname.endsWith(endpoint))).toBe(true))
  expect(calls.some((url) => url.pathname.endsWith('/budget-adjustments'))).toBe(false)
  expect(bodies).toHaveLength(0)
})
it('opens a legacy pending adjustment as read-only', async () => {
  const { onSelectTab } = mount(`adjustment:${id}`)
  expect(await screen.findByText(adjustment.reason)).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Confirm decision' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Back to adjustments' }))
  expect(onSelectTab).toHaveBeenCalledWith('in-year', { id: 'section:adjustments' })
  expect(bodies).toHaveLength(0)
})
it.each([undefined, `adjustment:${id}`])('shows the shared pool on a transfer in %s', async (itemId) => {
  server.use(
    http.get('*/api/v1/budget-adjustments', () =>
      envelope(pageData([{ ...adjustment, kind: 'FROM_SHARED_POOL', state: 'APPROVED' }]))
    )
  )
  mount(itemId)
  expect((await screen.findAllByText('Shared pool'))[0]).toBeVisible()
  expect((await screen.findAllByText('Transfer from shared pool'))[0]).toBeVisible()
  expect(bodies).toHaveLength(0)
})
it('finds an older deep-linked adjustment beyond the first thousand records and keeps decided records read-only', async () => {
  server.use(
    http.get('*/api/v1/budget-adjustments', ({ request }) => {
      const url = new URL(request.url)
      calls.push(url)
      const page = Number(url.searchParams.get('page'))
      return envelope({
        items: page === 11 ? [{ ...adjustment, state: 'APPROVED' }] : [],
        pagination: { page, pageSize: 100, totalItems: 1001, totalPages: 11 }
      })
    })
  )
  mount(`adjustment:${id}`)
  expect(await screen.findByText('Status: Applied')).toBeVisible()
  expect(calls.some((url) => url.searchParams.get('page') === '11')).toBe(true)
  expect(screen.queryByRole('button', { name: 'Confirm decision' })).not.toBeInTheDocument()
})
