import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { useState } from 'react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { FinancePurchaseInvoicesView } from './views/finance-purchase-invoices-view'

const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const task = {
  id,
  source: 'LICENSE_LOT',
  subject: { kind: 'LICENSE_LOT', id, planName: 'Creative plan', applicationName: 'Creative app' },
  servicePeriodMonth: '2026-12',
  paymentDate: '2026-12-01',
  dueOn: '2026-12-07',
  overdue: false,
  state: 'DONE',
  closedReason: 'ENDED',
  closedAt: '2026-12-05T01:00:00Z',
  assignee: null
}
const envelope = (data: unknown) => HttpResponse.json({ success: true, data })
const page = { page: 1, pageSize: 20, totalPages: 1, totalItems: 1 }
const filterCalls = vi.fn()
const server = setupServer(
  http.get('*/api/v1/purchase-invoices', () => envelope({ items: [], pagination: { ...page, totalItems: 0 } })),
  http.get('*/api/v1/purchase-invoices/missing-periods', () =>
    envelope({ items: [], pagination: { ...page, totalItems: 0 } })
  ),
  http.get('*/api/v1/invoice-tasks', ({ request }) => {
    const params = Object.fromEntries(new URL(request.url).searchParams)
    filterCalls(params)
    const item =
      params.state === 'DONE' ? task : { ...task, state: 'OPEN', overdue: true, closedAt: null, closedReason: null }
    return envelope({ items: [item], pagination: page })
  }),
  http.get(`*/api/v1/invoice-tasks/${id}`, () => envelope({ ...task, createdAt: '2026-12-01T01:00:00Z' }))
)

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())

it('reads invoice tasks separately from missing periods and opens a read-only task detail', async () => {
  await setAppLanguage('en', false)
  function Harness() {
    const [itemId, setItemId] = useState<string>()
    return <FinancePurchaseInvoicesView itemId={itemId} onSelectTab={(_, params) => setItemId(params?.id)} />
  }
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Harness />
    </QueryClientProvider>
  )
  expect(filterCalls).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('tab', { name: 'Invoice tasks' }))
  const table = await screen.findByRole('table')
  expect(within(table).getByText('Creative app')).toBeInTheDocument()
  expect(filterCalls).toHaveBeenCalledWith(expect.objectContaining({ state: 'OPEN', page: '1' }))
  fireEvent.click(screen.getByRole('combobox', { name: 'Deadline' }))
  fireEvent.click(screen.getByRole('option', { name: 'Overdue' }))
  await waitFor(() => expect(filterCalls).toHaveBeenCalledWith(expect.objectContaining({ overdue: 'true', page: '1' })))
  fireEvent.click(screen.getByRole('combobox', { name: 'Deadline' }))
  fireEvent.click(screen.getByRole('option', { name: 'All' }))
  fireEvent.click(screen.getByRole('combobox', { name: 'State' }))
  fireEvent.click(screen.getByRole('option', { name: 'Closed' }))
  await waitFor(() => expect(filterCalls).toHaveBeenCalledWith(expect.objectContaining({ state: 'DONE' })))
  fireEvent.click(within(await screen.findByRole('table')).getByRole('button', { name: 'View details' }))
  expect(await screen.findByRole('heading', { name: 'Invoice task details' })).toBeInTheDocument()
  expect(await screen.findByText('Period no longer payable')).toBeInTheDocument()
  expect(screen.getByText('Unassigned')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /submit invoice/i })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Back to invoice tasks' }))
  expect(screen.getByRole('tab', { name: 'Invoice tasks' })).toHaveAttribute('aria-selected', 'true')
})
