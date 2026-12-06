import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import axios from 'axios'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import type { SubscriptionResponseDtoDataLinesItem } from '~/shared/api/generated/model/subscriptions'
import { CatalogWorkspaces } from './components/catalog-workspaces'
import { CatalogSubscriptionLines } from './components/catalog-subscription-lines'
import { CatalogMissedAdjustment } from './components/catalog-missed-adjustment'
import { FinanceCatalogView } from './views/finance-catalog-view'
import { FinanceScreen } from '../finance-screen'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
const pagination = { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }
const line: SubscriptionResponseDtoDataLinesItem = {
  id: 'line-1',
  plan: { id: 'plan-1', name: 'Design Pro' },
  monthlyUnitPrice: { amount: '9007199254740993.25', currency: 'VND' },
  minimumSeats: 2,
  seatsToday: 5,
  assignedToday: 3,
  freeToday: 2,
  closedOn: null,
  closedReason: null,
  updatedAt: '2026-11-28T00:00:00.000Z'
}

beforeEach(async () => {
  request.mockReset()
  await setAppLanguage('en', false)
})

function mount(children: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {children}
    </QueryClientProvider>
  )
}

it('opens a subscription directly from a Finance notification and keeps the detail read only', async () => {
  const id = '3f6c2a1e-7b4d-4c8e-9a21-000000000101'
  const onClose = vi.fn()
  request.mockImplementation(async (config) =>
    config.url?.endsWith(`/subscriptions/${id}`)
      ? {
          data: {
            id,
            planName: 'Notified subscription',
            kind: 'TERM',
            status: 'DRAFT',
            missing: [],
            lines: [line],
            seats: null,
            purchasedQuantity: 8,
            originalPrice: { amount: '375000', currency: 'VND' },
            monthlyUnitPrice: { amount: '350000', currency: 'VND' }
          }
        }
      : { data: { kpi: null } }
  )
  mount(<FinanceCatalogView itemId={`subscription:${id}`} onClose={onClose} />)
  expect(await screen.findByRole('heading', { level: 1, name: /Notified subscription/ })).toBeInTheDocument()
  expect(screen.getByText('Current purchased seats').parentElement).toHaveTextContent('8')
  expect(screen.getByText('Original subscription unit price').parentElement).toHaveTextContent('375,000 VND')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.queryByPlaceholderText('Search applications')).not.toBeInTheDocument()
  expect(request.mock.calls.some(([config]) => config.url?.endsWith(`/subscriptions/${id}`))).toBe(true)
  expect(request.mock.calls.some(([config]) => config.url?.endsWith('/applications'))).toBe(false)
  expect(request.mock.calls.every(([config]) => config.method === 'GET')).toBe(true)
  expect(screen.queryByText('Design Pro')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Seats' }))
  expect((await screen.findAllByText('Design Pro')).length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole('button', { name: 'Back to list' }))
  expect(onClose).toHaveBeenCalledOnce()
})

it.each([1, 2])('opens the invoice-linked Seats tab for %i subscription lines', async (lineCount) => {
  const subscriptionId = '3f6c2a1e-7b4d-4c8e-9a21-000000000101'
  const invoiceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  const onSelectTab = vi.fn()
  request.mockImplementation(async (config) =>
    config.url?.endsWith(`/subscriptions/${subscriptionId}`)
      ? {
          data: {
            id: subscriptionId,
            planName: 'Professional',
            status: 'DRAFT',
            missing: [],
            lines: lineCount === 1 ? [line] : [line, { ...line, id: 'line-2' }]
          }
        }
      : { data: { items: [], pagination } }
  )
  mount(
    <MemoryRouter initialEntries={[`/dashboard/finance?sourceInvoiceId=${invoiceId}`]}>
      <FinanceScreen tab='saas-cost' itemId={`subscription:${subscriptionId}`} onSelectTab={onSelectTab} />
    </MemoryRouter>
  )
  expect(await screen.findByRole('button', { name: 'Seats', pressed: true })).toBeVisible()
  if (lineCount === 1) {
    expect(await screen.findByRole('region', { name: /^Seat ledger/ })).toBeVisible()
    expect(request.mock.calls.some(([config]) => config.url?.endsWith('/subscription-lines/line-1/seat-changes'))).toBe(
      true
    )
  } else {
    expect((await screen.findAllByText('Design Pro')).length).toBeGreaterThan(0)
    expect(screen.queryByRole('region', { name: /^Seat ledger/ })).not.toBeInTheDocument()
    expect(request.mock.calls.some(([config]) => config.url?.endsWith('/seat-changes'))).toBe(false)
  }
  fireEvent.click(screen.getAllByRole('button', { name: 'View details' })[0])
  const ledger = await screen.findByRole('region', { name: /^Seat ledger/ })
  expect(ledger.parentElement).toHaveFocus()
  fireEvent.click(screen.getByRole('button', { name: 'Back to invoice' }))
  expect(onSelectTab).toHaveBeenCalledExactlyOnceWith('purchase-invoices', { id: invoiceId })
})

it.each([
  ['NO_PROFILE', 'The vendor has no tax profile. Estimated tax is zero.'],
  ['NO_PRICE', 'Price not recorded']
])('shows the meaning of a %s subscription estimate', async (basis, message) => {
  const id = '3f6c2a1e-7b4d-4c8e-9a21-000000000101'
  request.mockImplementation(async (config) =>
    config.url?.endsWith(`/subscriptions/${id}`)
      ? {
          data: {
            id,
            planName: 'Test subscription',
            kind: 'TERM',
            status: 'DRAFT',
            missing: [],
            lines: [],
            monthlyUnitPrice: basis === 'NO_PRICE' ? null : { amount: '1000', currency: 'VND' },
            taxEstimate: {
              basis,
              estimatedCost: basis === 'NO_PRICE' ? '0' : '1000',
              taxAmount: '0',
              deductibleTaxAmount: '0',
              nonDeductibleTaxAmount: '0'
            }
          }
        }
      : { data: { kpi: null } }
  )
  mount(<FinanceCatalogView itemId={`subscription:${id}`} onClose={vi.fn()} />)
  const estimate = await screen.findByRole('region', { name: /estimate/i })
  expect(estimate).toHaveTextContent(message)
  if (basis === 'NO_PRICE') expect(estimate).not.toHaveTextContent('0 VND')
})

it('reads workspace list and details without exposing technical accounts or offering write actions', async () => {
  const workspace = {
    id: 'workspace-1',
    name: 'Design workspace',
    vendor: { id: 'vendor-1', name: 'Design vendor' },
    responsibleItAdmin: { employeeId: 'it-1', name: 'Responsible IT' },
    subscriptionCount: 2,
    workingAdminCount: 2,
    flags: ['ADMINS_BELOW_MINIMUM', 'NO_OWNER_EMAIL', 'NO_RESPONSIBLE']
  }
  request.mockImplementation(async (config) =>
    config.url?.endsWith('/workspaces')
      ? { data: { items: [workspace], pagination } }
      : {
          data: {
            ...workspace,
            ownerAccountEmail: 'hidden@example.org',
            adminNote: 'private technical note',
            admins: []
          }
        }
  )
  mount(<CatalogWorkspaces />)
  expect((await screen.findAllByText('Design workspace')).length).toBeGreaterThan(0)
  fireEvent.click(screen.getAllByRole('button', { name: 'View details' })[0])
  await waitFor(() =>
    expect(request.mock.calls.some(([config]) => config.url?.endsWith('/workspaces/workspace-1'))).toBe(true)
  )
  expect(screen.queryByText('hidden@example.org')).not.toBeInTheDocument()
  expect(screen.queryByText('private technical note')).not.toBeInTheDocument()
  expect(screen.getAllByText(/Too few working administrators/).length).toBeGreaterThan(0)
  expect(screen.getAllByText(/Owner email missing/).length).toBeGreaterThan(0)
  expect(screen.getAllByText(/No responsible IT administrator/).length).toBeGreaterThan(0)
  expect(request.mock.calls.every(([config]) => config.method === 'GET')).toBe(true)
})

it('opens only the selected line ledger and preserves decimal prices and purchase references', async () => {
  request.mockResolvedValue({
    data: {
      items: [
        {
          id: 'change-1',
          effectiveOn: '2026-11-28',
          delta: 2,
          reason: 'TOP_UP',
          source: 'GRANT',
          basis: 'REQUEST_ITEM',
          request: { id: 'request-1', code: 'REQ-001' },
          beneficiary: { employeeId: 'employee-1', employeeCode: 'E01', fullName: 'Seat beneficiary' },
          recordedBy: { employeeId: 'it-1', fullName: 'Ledger recorder' },
          autoRecorded: false,
          seatPurchase: { id: 'purchase-1', code: 'MUA-000123' },
          note: 'Bought for two approved requests',
          outOfProcess: false
        }
      ],
      pagination
    }
  })
  mount(<CatalogSubscriptionLines lines={[line]} />)
  expect(request).not.toHaveBeenCalled()
  expect(screen.getAllByText(/9,007,199,254,740,993\.25/).length).toBeGreaterThan(0)
  fireEvent.click(screen.getAllByRole('button', { name: 'View details' })[0])
  expect((await screen.findAllByText('MUA-000123')).length).toBeGreaterThan(0)
  expect(screen.getAllByText('REQ-001').length).toBeGreaterThan(0)
  const ledger = screen.getByRole('region', { name: /^Seat ledger/ })
  expect(ledger.querySelector('table')).toBeNull()
  expect(screen.getAllByText('Seat beneficiary').length).toBeGreaterThan(0)
  expect(screen.getAllByText('Ledger recorder').length).toBeGreaterThan(0)
  expect(request.mock.calls[0][0]).toMatchObject({ method: 'GET', params: { page: 1, pageSize: 10 } })
  expect(request.mock.calls[0][0].url).toContain('/subscription-lines/line-1/seat-changes')
})

it('requests KPI-4 by calendar month and shows the server totals and per-line amounts', async () => {
  request.mockResolvedValue({
    data: {
      kpi: {
        subscriptionId: 'subscription-1',
        totalSeatMonths: 4,
        totalAmount: { amount: '1234.50', currency: 'VND' },
        linesById: {
          'line-1': {
            planId: 'plan-1',
            missedSeats: 2,
            seatMonths: 4,
            amount: { amount: '1234.50', currency: 'VND' },
            monthsByMonth: {}
          }
        }
      }
    }
  })
  mount(<CatalogMissedAdjustment subscriptionId='subscription-1' lines={[line]} />)
  expect((await screen.findAllByText(/1,234\.50/)).length).toBeGreaterThan(0)
  fireEvent.change(screen.getByLabelText('Month'), { target: { value: '2027-02' } })
  await waitFor(() =>
    expect(
      request.mock.calls.map(([config, options]) => axios.getUri(axios.mergeConfig(config, options ?? {})))
    ).toEqual(expect.arrayContaining([expect.stringMatching(/\?months=2027-02-01$/)]))
  )
  expect((await screen.findAllByText('Design Pro')).length).toBeGreaterThan(0)
})
