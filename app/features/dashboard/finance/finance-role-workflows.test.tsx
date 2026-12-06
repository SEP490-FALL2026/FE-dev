import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { ParameterListResponseDtoDataItemsItem } from '~/shared/api/generated/model/operating-parameters'
import type { CostCenterPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/cost-centers'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { FinanceScreen } from './finance-screen'
import { FinanceBudgetParametersView } from './budget-parameters/views/finance-budget-parameters-view'
import type { FinanceTabKey } from './enums'
import { CostCenterDetail } from './cost-centers/components/cost-center-detail'
import { CostCenterCommitments } from './cost-centers/components/cost-center-commitments'
import { formatMoney } from './shared/finance-money'

const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const destinationId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const challengeId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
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
  http.get('*/api/v1/cost-centers', () =>
    envelope(pageData([center, { ...center, id: destinationId, code: 'DES', name: 'Design' }]))
  ),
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
    return envelope({ id, state: 'APPROVED' })
  }),
  http.post('*/api/v1/budget-adjustments/confirmation-challenges', async ({ request }) => {
    writes.push(await request.json())
    return envelope({
      challengeId,
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      resendAvailableAt: new Date(Date.now() + 60_000).toISOString(),
      sentTo: 'f***@example.com',
      statement: { version: 'BT-EXEC-1', text: 'Transfer statement from server' }
    })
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
function mountView(view: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  clients.push(client)
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{view}</MemoryRouter>
    </QueryClientProvider>
  )
}
function mount(tab: FinanceTabKey, itemId?: string) {
  return mountView(<FinanceScreen tab={tab} itemId={itemId} onSelectTab={vi.fn()} />)
}
it.each([
  ['budget-adjustments', '/budget-adjustments'],
  ['seat-charges', '/seat-month-charges'],
  ['out-of-process', '/out-of-process-cases'],
  ['policies', '/policies']
] as const)('makes the %s workflow reachable through the real Finance screen', async (tab, endpoint) => {
  mount(tab)
  await waitFor(() => expect(calls.some((url) => url.pathname.endsWith(endpoint))).toBe(true))
  expect(screen.queryByText('finance.budgetAdjustments')).not.toBeInTheDocument()
  expect(writes).toHaveLength(0)
})

it('opens the next page of commitments for the same cost center and year', async () => {
  server.use(
    http.get('*/api/v1/budget-commitments', ({ request }) => {
      const url = new URL(request.url)
      calls.push(url)
      const page = Number(url.searchParams.get('page') ?? 1)
      return envelope({
        items: [
          {
            id: String(page),
            request: { software: { name: `Commitment page ${page}` } },
            amount: money('1000'),
            held: money('1000'),
            invoiced: null,
            state: 'HELD',
            createdAt: '2026-01-01T00:00:00Z'
          }
        ],
        pagination: { page, pageSize: 50, totalItems: 51, totalPages: 2 }
      })
    })
  )
  const client = new QueryClient()
  clients.push(client)
  render(
    <QueryClientProvider client={client}>
      <CostCenterCommitments costCenterId={id} year={2026} />
    </QueryClientProvider>
  )
  expect((await screen.findAllByText('Commitment page 1'))[0]).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect((await screen.findAllByText('Commitment page 2'))[0]).toBeVisible()
  expect(
    calls.some(
      (url) =>
        url.searchParams.get('page') === '2' &&
        url.searchParams.get('costCenterId') === id &&
        url.searchParams.get('year') === '2026'
    )
  ).toBe(true)
})

it('resolves the cost center of an out-of-process expense beyond the first page', async () => {
  const laterCenter = { ...center, id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', code: 'LATE', name: 'Later center' }
  server.use(
    http.get('*/api/v1/cost-centers', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page') ?? 1)
      return envelope({
        items: page === 1 ? [center] : [laterCenter],
        pagination: { page, pageSize: 100, totalItems: 101, totalPages: 2 }
      })
    }),
    http.get('*/api/v1/out-of-process-cases', () =>
      envelope(
        pageData([
          {
            id,
            application: { name: 'Outside purchase' },
            state: 'OPEN',
            amount: money('1000'),
            costCenterId: laterCenter.id,
            revocation: { required: false },
            openedAt: '2026-01-01T00:00:00Z'
          }
        ])
      )
    )
  )
  mount('out-of-process')
  expect((await screen.findAllByText('LATE · Later center'))[0]).toBeVisible()
})

it('shows an adjustment summary and opens its read-only decision details from the list', async () => {
  server.use(
    http.get('*/api/v1/budget-adjustments', () =>
      envelope(
        pageData([
          {
            id,
            year: 2026,
            kind: 'TRANSFER',
            from: { code: 'ENG', name: 'Engineering' },
            to: { code: 'DES', name: 'Design' },
            amount: money('5000000'),
            reason: 'Move unused funds to Design.',
            transferReason: null,
            state: 'APPROVED',
            createdBy: { fullName: 'Finance Owner' },
            createdAt: '2026-11-30T00:00:00Z',
            decidedBy: { fullName: 'Spending Owner' },
            decidedAt: '2026-12-02T00:00:00Z',
            decisionReason: 'Approved for the planned renewal.',
            createdVersionId: id
          }
        ])
      )
    )
  )
  mount('budget-adjustments')
  const table = await screen.findByRole('table')
  const row = within(table).getByRole('row', { name: /Transfer.*Engineering.*Design.*Applied/i })
  expect(within(row).getByText(/5,000,000/)).toBeInTheDocument()
  expect(within(table).queryByText('Move unused funds to Design.')).not.toBeInTheDocument()
  const open = within(row).getByRole('button', { name: 'View details' })
  open.focus()
  fireEvent.click(open)

  const detail = screen.getByRole('dialog', { name: 'Budget adjustment details' })
  expect(within(detail).getByText('Move unused funds to Design.')).toBeInTheDocument()
  expect(within(detail).getByText('Finance Owner · 2026-11-30')).toBeInTheDocument()
  expect(within(detail).getByText('Decided by Spending Owner on 2026-12-02')).toBeInTheDocument()
  expect(within(detail).getByText('Approved for the planned renewal.')).toBeInTheDocument()
  expect(within(detail).getByText(/budget version of kind ADJUSTMENT/)).toBeInTheDocument()
  fireEvent.keyDown(detail, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(open).toHaveFocus()
  expect(writes).toHaveLength(0)
})

it('shows only transfers across all adjustment pages', async () => {
  server.use(
    http.get('*/api/v1/budget-adjustments', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page'))
      const item = {
        id: String(page),
        year: 2026,
        kind: page === 1 ? 'SUPPLEMENT' : page === 2 ? 'TRANSFER' : 'TO_SHARED_POOL',
        from: { code: 'ENG', name: 'Engineering' },
        to: page === 3 ? null : { code: 'DES', name: 'Design' },
        amount: money('5000000'),
        state: 'APPROVED'
      }
      return envelope({ items: [item], pagination: { page, pageSize: 100, totalItems: 3, totalPages: 3 } })
    })
  )
  mount('budget-adjustments')
  const table = await screen.findByRole('table')
  expect(within(table).getByText('Transfer')).toBeInTheDocument()
  expect(within(table).getByText('Transfer to shared pool')).toBeInTheDocument()
  expect(within(table).getByText('ENG · Engineering → Shared pool')).toBeInTheDocument()
  expect(within(table).queryByText('Supplement')).not.toBeInTheDocument()
  expect(screen.getByText('2 results')).toBeInTheDocument()
})

const sharedPool = {
  subscriptionId: id,
  paid: money('1000000'),
  invoiced: money('900000'),
  allocated: money('600000'),
  withoutCostCenter: money('0'),
  unallocated: money('400000'),
  idleCost: money('400000'),
  invoiceVariance: money('0'),
  invoiceVarianceInReview: money('0'),
  deviceLotPurchases: money('0'),
  replacementKeys: money('0'),
  flags: { NO_PRICE: false, NO_QUANTITY: false }
}

it('opens seat and shared-pool details from compact summaries', async () => {
  server.use(
    http.get('*/api/v1/seat-month-charges', () =>
      envelope({
        ...pageData([
          {
            id,
            subscriptionId: id,
            employee: { fullName: 'Seat Holder', employeeCode: 'NV-01' },
            department: { name: 'Engineering' },
            costCenter: center,
            days: 15,
            daysInMonth: 30,
            monthlyPrice: money('1000000'),
            amount: money('500000'),
            appliedToCommitment: money('100000')
          }
        ]),
        poolLines: [sharedPool]
      })
    )
  )
  mount('seat-charges')
  const seatTable = await screen.findByRole('region', { name: 'Seat-months by holder' })
  const poolTable = screen.getByRole('region', { name: 'Shared pool lines' })
  expect(within(seatTable).getAllByText(/500,000/).length).toBeGreaterThan(0)
  expect(within(seatTable).queryByText('Price of a month')).not.toBeInTheDocument()
  expect(within(poolTable).queryByText('Idle seat cost')).not.toBeInTheDocument()
  fireEvent.click(within(within(seatTable).getByRole('table')).getByRole('button', { name: 'View details' }))
  const seat = screen.getByRole('dialog', { name: 'Seat cost details' })
  expect(within(seat).getByText('Price of a month')).toBeInTheDocument()
  expect(within(seat).getByText('Taken from commitment')).toBeInTheDocument()
  fireEvent.keyDown(seat, { key: 'Escape' })

  fireEvent.click(within(within(poolTable).getByRole('table')).getByRole('button', { name: 'View details' }))
  const pool = screen.getByRole('dialog', { name: 'Shared pool cost details' })
  expect(within(pool).getByText('Invoiced')).toBeInTheDocument()
  expect(within(pool).getByText('Idle seat cost')).toBeInTheDocument()
})

it('keeps the shared pool visible with a short notice when there are no holder rows', async () => {
  server.use(http.get('*/api/v1/seat-month-charges', () => envelope({ ...pageData(), poolLines: [sharedPool] })))
  mount('seat-charges')
  expect(await screen.findByRole('region', { name: 'Shared pool lines' })).toBeInTheDocument()
  expect(screen.getByText('No holder charges match these filters.')).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'Seat-months by holder' })).not.toBeInTheDocument()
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
  mountView(<FinanceBudgetParametersView />)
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
  mountView(<FinanceBudgetParametersView />)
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
async function prepareTransfer(reason: string) {
  fireEvent.click(await screen.findByRole('button', { name: 'New transfer' }))
  fireEvent.click(await screen.findByRole('combobox', { name: /From Cost Center/ }))
  fireEvent.click(await screen.findByRole('option', { name: /ENG/ }))
  fireEvent.click(await screen.findByRole('combobox', { name: /To Cost Center/ }))
  fireEvent.click(await screen.findByRole('option', { name: /DES/ }))
  const amount = screen.getByRole('textbox', { name: 'Amount' })
  fireEvent.change(amount, { target: { value: '1234' } })
  expect(amount).toHaveValue('1,234')
  fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: reason } })
  fireEvent.click(screen.getByRole('button', { name: 'Review transfer' }))
}

async function confirmTransfer() {
  expect(screen.getByRole('button', { name: 'Confirm transfer' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Send code' }))
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Transfer statement from server' }))
  fireEvent.change(screen.getByRole('textbox', { name: /Email code/ }), { target: { value: '012345' } })
  const confirm = screen.getByRole('button', { name: 'Confirm transfer' })
  fireEvent.click(confirm)
  fireEvent.click(confirm)
}

it('uses the same transfer details for the email challenge and confirmation', async () => {
  mount('budget-adjustments')
  await prepareTransfer('  Move unused budget  ')
  expect(writes).toHaveLength(0)
  await confirmTransfer()
  const transfer = {
    year: new Date().getFullYear(),
    kind: 'TRANSFER',
    fromCostCenterId: id,
    toCostCenterId: destinationId,
    amount: { amount: '1234' },
    reason: 'Move unused budget'
  }
  await waitFor(() =>
    expect(writes).toEqual([
      transfer,
      { ...transfer, challengeId, code: '012345', statementVersion: 'BT-EXEC-1', statementAccepted: true }
    ])
  )
})

it.each([
  {
    kind: 'TO_SHARED_POOL',
    label: 'Cost Center to shared pool',
    field: 'From Cost Center',
    endpoint: { fromCostCenterId: id }
  },
  {
    kind: 'FROM_SHARED_POOL',
    label: 'Shared pool to Cost Center',
    field: 'To Cost Center',
    endpoint: { toCostCenterId: id }
  }
])(
  'sends only the Cost Center side and echoes the OTP statement for $kind',
  async ({ kind, label, field, endpoint }) => {
    server.use(
      http.get('*/api/v1/budget-cycles/:year', () =>
        envelope({ status: 'LOCKED', sharedPoolReserveEffective: '100000', reserveEditable: false })
      ),
      http.post('*/api/v1/budget-adjustments/confirmation-challenges', async ({ request }) => {
        writes.push(await request.json())
        return envelope({
          challengeId,
          expiresAt: new Date(Date.now() + 600_000).toISOString(),
          resendAvailableAt: new Date(Date.now() + 60_000).toISOString(),
          sentTo: 'f***@example.com',
          statement: { version: 'BT-POOL-EXEC-1', text: 'Transfer statement from server' }
        })
      })
    )
    mount('budget-adjustments')
    fireEvent.click(await screen.findByRole('button', { name: 'New transfer' }))
    fireEvent.click(await screen.findByRole('combobox', { name: 'Transfer direction' }))
    fireEvent.click(await screen.findByRole('option', { name: label }))
    fireEvent.click(screen.getByRole('combobox', { name: field }))
    fireEvent.click(await screen.findByRole('option', { name: /ENG/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Amount' }), { target: { value: '1234' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: 'Rebalance shared pool' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review transfer' }))
    await confirmTransfer()
    const transfer = {
      year: new Date().getFullYear(),
      kind,
      ...endpoint,
      amount: { amount: '1234' },
      reason: 'Rebalance shared pool'
    }
    await waitFor(() =>
      expect(writes).toEqual([
        transfer,
        { ...transfer, challengeId, code: '012345', statementVersion: 'BT-POOL-EXEC-1', statementAccepted: true }
      ])
    )
  }
)
it('blocks a second adjustment when the first response leaves its outcome uncertain', async () => {
  server.use(
    http.post('*/api/v1/budget-adjustments', async ({ request }) => {
      writes.push(await request.json())
      return HttpResponse.json({ success: false, error: { code: 'HTTP_INTERNAL_SERVER_ERROR' } }, { status: 503 })
    })
  )
  mount('budget-adjustments')
  await prepareTransfer('Check transfer outcome before retry')
  await confirmTransfer()
  const blocked = await screen.findByRole('button', { name: 'Check the transfer history first' })
  expect(blocked).toBeDisabled()
  fireEvent.click(blocked)
  expect(writes).toHaveLength(2)
  expect(screen.queryByRole('button', { name: 'Edit transfer details' })).not.toBeInTheDocument()
})

it.each(['transfer', 'decline'] as const)(
  'lets Finance %s a submitted request from a department head',
  async (action) => {
    server.use(
      http.get('*/api/v1/budget-adjustment-requests', ({ request }) => {
        calls.push(new URL(request.url))
        return envelope(
          pageData([
            {
              id,
              year: 2027,
              direction: 'ASK',
              amount: money('50000'),
              costCenter: center,
              reason: 'Needs funding for renewals',
              state: 'SUBMITTED',
              requestedAt: '2026-12-04T00:00:00Z'
            }
          ])
        )
      }),
      http.post('*/api/v1/budget-adjustment-requests/:id/decline', async ({ params, request }) => {
        writes.push({ id: params.id, data: await request.json() })
        return envelope({ id, state: 'DECLINED' })
      })
    )
    mount('budget-adjustments', 'requests')
    fireEvent.click(within(await screen.findByRole('table')).getByRole('button', { name: 'View details' }))
    expect(calls[0].searchParams.get('state')).toBe('SUBMITTED')
    expect(screen.getByText('Needs funding for renewals')).toBeVisible()
    if (action === 'decline') {
      fireEvent.click(screen.getByRole('button', { name: 'Decline request' }))
      const confirm = screen.getByRole('button', { name: 'Confirm decline' })
      expect(confirm).toBeDisabled()
      fireEvent.change(screen.getByRole('textbox', { name: 'Reason for declining' }), {
        target: { value: '  No funds to transfer  ' }
      })
      fireEvent.click(confirm)
      await waitFor(() => expect(writes).toEqual([{ id, data: { reason: 'No funds to transfer' } }]))
    } else {
      fireEvent.click(screen.getByRole('button', { name: 'New transfer' }))
      expect(screen.queryByRole('combobox', { name: /To Cost Center/ })).not.toBeInTheDocument()
      fireEvent.click(await screen.findByRole('combobox', { name: /From Cost Center/ }))
      fireEvent.click(await screen.findByRole('option', { name: /DES/ }))
      fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: 'Fund renewals' } })
      fireEvent.click(screen.getByRole('button', { name: 'Review transfer' }))
      await confirmTransfer()
      await waitFor(() =>
        expect(writes[1]).toMatchObject({
          year: 2027,
          adjustmentRequestId: id,
          fromCostCenterId: destinationId,
          toCostCenterId: id,
          amount: { amount: '50000' }
        })
      )
    }
  }
)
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
