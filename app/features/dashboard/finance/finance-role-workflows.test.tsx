import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { ParameterListResponseDtoDataItemsItem } from '~/shared/api/generated/model/operating-parameters'
import type { CostCenterPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/cost-centers'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { FinanceScreen } from './finance-screen'
import type { FinanceTabKey } from './enums'
import { CostCenterDetail } from './cost-centers/components/cost-center-detail'
import { formatMoney } from './shared/finance-money'

const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const center: CostCenterPageResponseDtoDataItemsItem = {
  id,
  code: 'ENG',
  name: 'Engineering',
  kind: 'UNIT',
  status: 'ACTIVE',
  department: null,
  linkedAt: null,
  deactivatedAt: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z'
}
const parameter: ParameterListResponseDtoDataItemsItem = {
  key: 'BUDGET_RESERVE_DEFAULT_PERCENT',
  label: 'Reserve',
  group: 'BUDGET',
  groupLabel: 'Budget',
  value: 10,
  default: 10,
  isDefault: true,
  unit: 'percent',
  unitLabel: '%',
  description: 'Default reserve',
  constraints: { kind: 'int', min: 0, max: 100 },
  changedAt: null
}
const money = (amount: string) => ({ amount, currency: 'VND' })
const envelope = (data: unknown) =>
  HttpResponse.json({ success: true, message: 'FINANCE.FETCHED', messageText: null, data })
const pageData = (items: unknown[] = []) => ({
  items,
  pagination: { page: 1, pageSize: 20, totalItems: items.length, totalPages: 1 }
})
const calls: URL[] = []
const writes: unknown[] = []
const clients: QueryClient[] = []
const server = setupServer(
  ...[
    'budget-adjustments',
    'out-of-process-cases',
    'vendors',
    'policies',
    'subscriptions',
    'budget-commitments',
    'budget-versions'
  ].map((endpoint) =>
    http.get(`*/api/v1/${endpoint}`, ({ request }) => {
      calls.push(new URL(request.url))
      return envelope(pageData())
    })
  ),
  http.get('*/api/v1/cost-centers', () => envelope(pageData([center]))),
  http.get('*/api/v1/cost-centers/:id/employees', () => envelope(pageData())),
  http.get('*/api/v1/budget-cycles/:year', () =>
    envelope({ year: 2026, status: 'LOCKED', submissionDeadline: '2026-01-01' })
  ),
  http.get('*/api/v1/budget-cycles/:year/package', () =>
    envelope({
      year: 2026,
      annualCeiling: money('100000'),
      sharedPoolReserve: money('1000'),
      available: money('99000')
    })
  ),
  http.get('*/api/v1/seat-month-charges', ({ request }) => {
    calls.push(new URL(request.url))
    return envelope({ ...pageData(), poolLines: [], unallocated: money('0') })
  }),
  http.get('*/api/v1/operating-parameters', ({ request }) => {
    calls.push(new URL(request.url))
    return envelope({ items: [parameter] })
  }),
  http.get('*/api/v1/operating-parameters/:key/history', () => envelope({ items: [], hasMore: false })),
  http.put('*/api/v1/operating-parameters/:key', async ({ request }) => {
    writes.push(await request.json())
    await delay(40)
    return envelope({ parameter, changed: true })
  }),
  http.post('*/api/v1/budget-adjustments', async ({ request }) => {
    const body = await request.json()
    writes.push(body)
    await delay(40)
    return envelope({ id, state: 'PENDING' })
  }),
  http.get('*/api/v1/budgets', () =>
    envelope(
      pageData([
        {
          costCenter: center,
          year: 2026,
          status: 'ACTIVE',
          base: money('1000'),
          reserve: money('100'),
          total: money('1100'),
          effectiveBudget: {
            base: money('2000'),
            reserve: money('100'),
            total: money('2100'),
            adjustment: money('1000')
          },
          committed: money('0'),
          spent: money('0'),
          pendingSpend: money('5'),
          runningUncommitted: money('7'),
          remaining: money('2088'),
          overCommitted: false
        }
      ])
    )
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
beforeEach(async () => {
  calls.length = 0
  writes.length = 0
  await setAppLanguage('en', false)
})
afterEach(() => {
  server.resetHandlers()
  clients.splice(0).forEach((client) => client.clear())
})
function mount(tab: FinanceTabKey) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  clients.push(client)
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <FinanceScreen tab={tab} onSelectTab={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}
it.each([
  ['budget-adjustments', '/budget-adjustments'],
  ['seat-charges', '/seat-month-charges'],
  ['out-of-process', '/out-of-process-cases'],
  ['vendor-tax', '/vendors'],
  ['budget-parameters', '/operating-parameters'],
  ['policies', '/policies']
] as const)('makes the %s workflow reachable through the real Finance screen', async (tab, endpoint) => {
  mount(tab)
  await waitFor(() => expect(calls.some((url) => url.pathname.endsWith(endpoint))).toBe(true))
  expect(screen.queryByText('finance.budgetAdjustments')).not.toBeInTheDocument()
  expect(writes).toHaveLength(0)
})
it('saves the parameter with a required trimmed reason only once and retains the draft after validation failure', async () => {
  server.use(
    http.put('*/api/v1/operating-parameters/:key', async ({ request }) => {
      writes.push(await request.json())
      await delay(40)
      return HttpResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid value', requestId: id } },
        { status: 422 }
      )
    })
  )
  mount('budget-parameters')
  fireEvent.click(await screen.findByRole('button', { name: /Change Default reserve/ }))
  const valueInput = await screen.findByRole('textbox', { name: /Value/ })
  fireEvent.change(valueInput, { target: { value: '12' } })
  const save = screen.getByRole('button', { name: 'Save value' })
  expect(save).toBeDisabled()
  fireEvent.change(screen.getByRole('textbox', { name: /Reason for the change/ }), {
    target: { value: '  Match the approved plan  ' }
  })
  fireEvent.click(save)
  fireEvent.click(save)
  await waitFor(() => expect(writes).toEqual([{ value: 12, reason: 'Match the approved plan' }]))
  await waitFor(() => expect(save).not.toBeDisabled())
  expect(valueInput).toHaveValue('12')
  expect(screen.getByRole('textbox', { name: /Reason for the change/ })).toHaveValue('  Match the approved plan  ')
})
it('shows the account and reason in parameter history and explicitly marks legacy missing values', async () => {
  server.use(
    http.get('*/api/v1/operating-parameters/:key/history', () =>
      envelope({
        items: [
          {
            value: 12,
            from: '2026-11-30T02:00:00Z',
            until: null,
            changedByAppUserId: id,
            reason: 'Approved reserve adjustment'
          },
          {
            value: 10,
            from: '2026-11-01T02:00:00Z',
            until: '2026-11-30T02:00:00Z',
            changedByAppUserId: null,
            reason: null
          }
        ],
        hasMore: false
      })
    )
  )
  mount('budget-parameters')
  fireEvent.click(await screen.findByRole('button', { name: /Change Default reserve/ }))
  expect(await screen.findByText('Approved reserve adjustment')).toBeVisible()
  expect(screen.getByText(id)).toBeVisible()
  expect(screen.getAllByText('Not recorded')).toHaveLength(2)
  fireEvent.change(screen.getByRole('textbox', { name: /Value/ }), { target: { value: '12' } })
  const reason = screen.getByRole('textbox', { name: /Reason for the change/ })
  fireEvent.change(reason, { target: { value: '   ' } })
  expect(screen.getByRole('button', { name: 'Save value' })).toBeDisabled()
  expect(reason).toHaveAttribute('aria-invalid', 'true')
  expect(reason).toHaveAccessibleDescription(/1.*500/)
})
it('creates a supplement using decimal money and only the destination required by its kind', async () => {
  mount('budget-adjustments')
  fireEvent.click(await screen.findByRole('button', { name: 'New adjustment' }))
  fireEvent.click(await screen.findByRole('combobox', { name: /To Cost Center/ }))
  fireEvent.click(await screen.findByRole('option', { name: /ENG/ }))
  fireEvent.change(screen.getByRole('textbox', { name: /Amount/ }), { target: { value: '1234.25' } })
  fireEvent.change(screen.getByRole('textbox', { name: /Reason/ }), {
    target: { value: '  Approved additional capacity  ' }
  })
  const send = screen.getByRole('button', { name: 'Send for decision' })
  await waitFor(() => expect(send).not.toBeDisabled())
  fireEvent.click(send)
  fireEvent.click(send)
  await waitFor(() =>
    expect(writes).toEqual([
      {
        year: new Date().getFullYear(),
        kind: 'SUPPLEMENT',
        toCostCenterId: id,
        amount: { amount: '1234.25' },
        reason: 'Approved additional capacity'
      }
    ])
  )
})
it('blocks a second adjustment when the first response leaves its outcome uncertain', async () => {
  server.use(
    http.post('*/api/v1/budget-adjustments', async ({ request }) => {
      writes.push(await request.json())
      return HttpResponse.json({ success: false, error: { code: 'HTTP_INTERNAL_SERVER_ERROR' } }, { status: 503 })
    })
  )
  mount('budget-adjustments')
  fireEvent.click(await screen.findByRole('button', { name: 'New adjustment' }))
  fireEvent.click(await screen.findByRole('combobox', { name: /To Cost Center/ }))
  fireEvent.click(await screen.findByRole('option', { name: /ENG/ }))
  fireEvent.change(screen.getByRole('textbox', { name: /Amount/ }), { target: { value: '1234.25' } })
  const reason = screen.getByRole('textbox', { name: /Reason/ })
  fireEvent.change(reason, { target: { value: 'Check approval outcome before retry' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send for decision' }))
  const blocked = await screen.findByRole('button', { name: 'Check the adjustment list first' })
  expect(blocked).toBeDisabled()
  fireEvent.click(blocked)
  expect(writes).toHaveLength(1)
  expect(reason).toHaveValue('Check approval outcome before retry')
})
it('uses effective figures in Cost Center details and explains pending and uncommitted costs', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  clients.push(client)
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <CostCenterDetail item={center} year={2026} onClose={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  expect(await screen.findByText(formatMoney(money('2100'), 'en'))).toBeVisible()
  expect(screen.getByText(formatMoney(money('2000'), 'en'))).toBeVisible()
  expect(screen.queryByText(formatMoney(money('1100'), 'en'))).not.toBeInTheDocument()
  expect(screen.getByText(formatMoney(money('7'), 'en'))).toBeVisible()
  expect(screen.getByText(formatMoney(money('5'), 'en'))).toBeVisible()
})
