import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse, delay } from 'msw'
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
  adjustmentRequestId: null,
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
  createdVersionId: null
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
    await delay(40)
    return envelope({ ...adjustment, state: 'APPROVED' })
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
it('opens the pending adjustment queue by default and requests server filters without deciding on read', async () => {
  const { onSelectTab } = mount()
  await screen.findAllByText('Engineering')
  expect(calls[0].searchParams.get('state')).toBe('PENDING')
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
it('approves exactly once and returns to the adjustment list after server confirmation', async () => {
  const { onSelectTab } = mount(`adjustment:${id}`)
  const confirm = await screen.findByRole('button', { name: 'Confirm decision' })
  fireEvent.click(confirm)
  fireEvent.click(confirm)
  await waitFor(() => expect(bodies).toEqual([{ decision: 'APPROVE' }]))
  await waitFor(() => expect(onSelectTab).toHaveBeenCalledWith('in-year', { id: 'section:adjustments' }))
})
it('requires a reason to reject and retains the draft when the backend refuses the decision', async () => {
  server.use(
    http.post('*/api/v1/budget-adjustments/:id/decision', async ({ request }) => {
      bodies.push(await request.json())
      return HttpResponse.json(
        { success: false, error: { code: 'BUDGET_ADJUSTMENT.NOT_PENDING', message: 'Conflict', requestId: id } },
        { status: 409 }
      )
    })
  )
  const { onSelectTab } = mount(`adjustment:${id}`)
  fireEvent.click(await screen.findByRole('combobox', { name: 'Decision' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Reject' }))
  const confirm = screen.getByRole('button', { name: 'Confirm decision' })
  expect(confirm).toBeDisabled()
  fireEvent.change(screen.getByRole('textbox', { name: /Decision reason/ }), {
    target: { value: '  Not supported by the forecast  ' }
  })
  fireEvent.click(confirm)
  await waitFor(() => expect(bodies).toEqual([{ decision: 'REJECT', reason: 'Not supported by the forecast' }]))
  await waitFor(() => expect(confirm).not.toBeDisabled())
  expect(screen.getByRole('textbox', { name: /Decision reason/ })).toHaveValue('  Not supported by the forecast  ')
  expect(onSelectTab).not.toHaveBeenCalled()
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
  expect(await screen.findByText('Adjustment already decided: Approved')).toBeVisible()
  expect(calls.some((url) => url.searchParams.get('page') === '11')).toBe(true)
  expect(screen.queryByRole('button', { name: 'Confirm decision' })).not.toBeInTheDocument()
})
