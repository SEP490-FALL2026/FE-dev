import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import type { AdjustmentRequestListResponseDtoDataItemsItem } from '~/shared/api/generated/model/budget-adjustment-requests'
import { employeeId, planId, requestId, pageResponse } from '../../../../../test/fixtures/employee-api'
import { managerReadHandlers, openCycleBudget } from '../../../../../test/fixtures/manager-integration'
import { budgetMoney } from '../../../../../test/fixtures/manager-budget-review'
import { ManagerBudgetRequests } from './components/manager-budget-requests'
import { ManagerBudgetFigures } from './components/manager-budget-figures'
import { ManagerBudgetVersions } from './components/manager-budget-versions'

const requestRecord: AdjustmentRequestListResponseDtoDataItemsItem = {
  id: requestId,
  year: 2026,
  costCenter: { id: employeeId, code: 'ENG', name: 'Engineering' },
  direction: 'ASK',
  counterpartCostCenter: null,
  amount: budgetMoney('20000'),
  reason: 'Additional project needs',
  state: 'SUBMITTED',
  requestedBy: null,
  requestedAt: '2026-12-04T10:00:00Z',
  answeredBy: null,
  answeredAt: null,
  declineReason: null,
  adjustmentId: null
}
let records: AdjustmentRequestListResponseDtoDataItemsItem[] = []
let cycle = 'LOCKED'
let hasEffectiveBudget = false
const server = setupServer(
  http.get('*/api/v1/budgets/mine', () =>
    HttpResponse.json({
      success: true,
      data: {
        budget: {
          ...openCycleBudget,
          year: 2026,
          effectiveBudget: hasEffectiveBudget
            ? { base: budgetMoney('100000'), reserve: budgetMoney('20000'), total: budgetMoney('120000') }
            : null,
          cycle: { ...openCycleBudget.cycle, status: cycle }
        }
      }
    })
  ),
  http.get('*/api/v1/budget-adjustment-requests', ({ request }) => {
    const state = new URL(request.url).searchParams.get('state')
    return HttpResponse.json(pageResponse(records.filter((item) => !state || item.state === state)))
  }),
  ...managerReadHandlers
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
beforeEach(async () => {
  records = []
  cycle = 'LOCKED'
  hasEffectiveBudget = false
  await setAppLanguage('en', false)
})
function mount(children?: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/?year=2026&budgetView=requests']}>
        {children ?? <ManagerBudgetRequests year={2026} costCenterId={employeeId} />}
      </MemoryRouter>
    </QueryClientProvider>
  )
  return client
}
async function openForm() {
  await waitFor(() => expect(screen.getByRole('button', { name: 'Request additional budget' })).toBeEnabled(), {
    timeout: 5000
  })
  fireEvent.click(screen.getByRole('button', { name: 'Request additional budget' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Amount' }), { target: { value: '20000' } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), {
    target: { value: '  Additional project needs  ' }
  })
}
it('submits ASK without a source or recipient and does not require an existing effective budget', async () => {
  const sent = vi.fn()
  server.use(
    http.post('*/api/v1/budget-adjustment-requests', async ({ request }) => {
      sent(await request.json())
      records = [requestRecord]
      return HttpResponse.json({ success: true, data: requestRecord })
    })
  )
  mount()
  await openForm()
  expect(screen.queryByLabelText(/recipient|counterpart/i)).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Send budget request' }))
  fireEvent.click(screen.getByRole('button', { name: 'Send budget request' }))
  await waitFor(() =>
    expect(sent).toHaveBeenCalledExactlyOnceWith({
      year: 2026,
      costCenterId: employeeId,
      direction: 'ASK',
      amount: { amount: '20000' },
      reason: 'Additional project needs'
    })
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(await screen.findByText(/already has a request awaiting Finance/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Request additional budget' })).toBeDisabled()
})
it('offers unused funds to an official recipient without reading restricted catalogues', async () => {
  hasEffectiveBudget = true
  const sent = vi.fn()
  server.use(
    http.post('*/api/v1/budget-adjustment-requests', async ({ request }) => {
      sent(await request.json())
      const record = {
        ...requestRecord,
        direction: 'GIVE' as const,
        counterpartCostCenter: { id: planId, code: 'OPS', name: 'Operations' }
      }
      records = [record]
      return HttpResponse.json({ success: true, data: record })
    })
  )
  mount()
  const button = screen.getByRole('button', { name: 'Offer unused budget' })
  await waitFor(() => expect(button).toBeEnabled())
  fireEvent.click(button)
  fireEvent.change(screen.getByRole('textbox', { name: 'Recipient cost center ID' }), { target: { value: planId } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Amount' }), { target: { value: '20000' } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: '  Unused project funds  ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send budget request' }))
  fireEvent.click(screen.getByRole('button', { name: 'Send budget request' }))
  await waitFor(() =>
    expect(sent).toHaveBeenCalledExactlyOnceWith({
      year: 2026,
      costCenterId: employeeId,
      direction: 'GIVE',
      counterpartCostCenterId: planId,
      amount: { amount: '20000' },
      reason: 'Unused project funds'
    })
  )
  expect(await screen.findByText('Operations')).toBeVisible()
})
it.each(['not-a-uuid', employeeId])('keeps a GIVE draft and blocks an invalid recipient %s', async (recipient) => {
  hasEffectiveBudget = true
  const sent = vi.fn()
  server.use(http.post('*/api/v1/budget-adjustment-requests', sent))
  mount()
  const button = screen.getByRole('button', { name: 'Offer unused budget' })
  await waitFor(() => expect(button).toBeEnabled())
  fireEvent.click(button)
  fireEvent.change(screen.getByRole('textbox', { name: 'Recipient cost center ID' }), { target: { value: recipient } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Amount' }), { target: { value: '20000' } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: 'Unused funds' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send budget request' }))
  expect(sent).not.toHaveBeenCalled()
  expect(screen.getByRole('textbox', { name: 'Recipient cost center ID' })).toBeInvalid()
  expect(screen.getByRole('textbox', { name: 'Reason' })).toHaveValue('Unused funds')
})
it('does not offer funds without an effective budget and disables both directions for an open request', async () => {
  records = [requestRecord]
  mount()
  await screen.findByText(/already has a request awaiting Finance/)
  expect(screen.getByRole('button', { name: 'Offer unused budget' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Request additional budget' })).toBeDisabled()
})
it('blocks a request before the budget cycle is locked', async () => {
  cycle = 'OPEN'
  mount()
  expect(await screen.findByText(/available after the budget cycle has been locked/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Request additional budget' })).toBeDisabled()
})
it('blocks another request when Finance has not answered the first one', async () => {
  records = [requestRecord]
  mount()
  expect(await screen.findByText(/already has a request awaiting Finance/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Request additional budget' })).toBeDisabled()
})
it('retains the entered fields and locks sending after an ambiguous write', async () => {
  const sent = vi.fn()
  server.use(
    http.post('*/api/v1/budget-adjustment-requests', () => {
      sent()
      return HttpResponse.error()
    })
  )
  mount()
  await openForm()
  fireEvent.click(screen.getByRole('button', { name: 'Send budget request' }))
  await screen.findByRole('button', { name: 'Reload to check the result' })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Send budget request' })).toBeDisabled())
  expect(screen.getByRole('textbox', { name: 'Reason' })).toHaveValue('  Additional project needs  ')
  expect(screen.getByRole('textbox', { name: 'Amount' })).toHaveValue('20,000')
  expect(sent).toHaveBeenCalledOnce()
})
it('displays Finance replies, while excluding other years and cost centers', async () => {
  records = [
    {
      ...requestRecord,
      state: 'DECLINED',
      answeredAt: '2026-12-04T11:00:00Z',
      declineReason: 'Use remaining allocated funds first'
    },
    { ...requestRecord, id: planId, year: 2027, reason: 'Other year' },
    {
      ...requestRecord,
      id: planId,
      costCenter: { id: planId, code: 'OTHER', name: 'Other department' },
      reason: 'Other department reason'
    }
  ]
  mount()
  expect(await screen.findByText('Use remaining allocated funds first')).toBeVisible()
  expect(screen.queryByText('Other year')).not.toBeInTheDocument()
  expect(screen.queryByText('Other department reason')).not.toBeInTheDocument()
})
it('does not read or submit requests for a cost center outside the current department', async () => {
  mount(<ManagerBudgetRequests year={2026} costCenterId={planId} />)
  await screen.findByText(/cycle has been locked/)
  expect(screen.getByRole('button', { name: 'Request additional budget' })).toBeDisabled()
})
it.each([null, '110.50'])('reads scoped indicator pages and renders the server pace %s', async (pacePercent) => {
  const pages: number[] = []
  server.use(
    http.get('*/api/v1/budget-review-figures', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page'))
      pages.push(page)
      const line = {
        costCenter: { id: page === 1 ? planId : employeeId, code: 'ENG', name: 'Engineering' },
        base: budgetMoney('100000'),
        reserve: budgetMoney('20000'),
        spent: budgetMoney('0'),
        committed: budgetMoney('10000'),
        pendingSpend: budgetMoney('5000'),
        remaining: budgetMoney('85000'),
        forecast: budgetMoney('140000'),
        pacePercent,
        light: 'RED'
      }
      return HttpResponse.json({
        success: true,
        data: { year: 2026, asOf: '2026-12-04', asOfMonth: 11, currency: 'VND', ...pageResponse([line], page, 2).data }
      })
    })
  )
  mount(<ManagerBudgetFigures year={2026} costCenterId={employeeId} />)
  expect(await screen.findByText('Red')).toBeVisible()
  expect(screen.getByText(/Calculated on/)).toHaveTextContent('month 11')
  expect(screen.getByText('Year-end forecast (estimate)')).toBeVisible()
  expect(screen.getByText(pacePercent === null ? '—' : '110.5 %')).toBeVisible()
  expect(pages).toEqual([1, 2])
})
it('distinguishes an approved version awaiting Finance issuance from an effective issued version', async () => {
  server.use(
    http.get('*/api/v1/budgets/mine/versions', () =>
      HttpResponse.json(
        pageResponse([
          { id: requestId, year: 2026, number: 1, state: 'APPROVED_AWAITING_ISSUE', sentAt: '2026-12-04T10:00:00Z' },
          { id: planId, year: 2026, number: 2, state: 'APPROVED', sentAt: '2026-12-04T10:00:00Z' }
        ])
      )
    )
  )
  mount(<ManagerBudgetVersions year={2026} costCenterId={employeeId} />)
  expect(await screen.findByText('Awaiting issuance')).toBeVisible()
  expect(screen.getByText('Issued')).toBeVisible()
  expect(screen.getByText(/Finance must issue it/)).toBeVisible()
})
