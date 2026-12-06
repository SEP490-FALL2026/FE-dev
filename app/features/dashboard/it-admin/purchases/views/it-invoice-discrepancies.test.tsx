import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import type { InvoiceDiscrepancyResponseDtoData } from '~/shared/api/generated/model/invoice-discrepancies/invoiceDiscrepancyResponseDtoData'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItInvoicesView } from './it-invoices-view'

const pagination = { page: 1, pageSize: 20, totalItems: 41, totalPages: 3 }
const discrepancy: NonNullable<InvoiceDiscrepancyResponseDtoData> = {
  id: 'difference-1',
  state: 'CLOSED',
  mismatches: ['QUANTITY', 'EXPECTED_AMOUNT'],
  openedAt: '2026-12-01T03:00:00Z',
  outcome: 'EXPLAINED',
  purchaseInvoice: {
    id: 'invoice-1',
    vendorId: 'vendor-1',
    vendorInvoiceNumber: 'INV-DIFFERENCE',
    servicePeriodMonth: '2026-12',
    linkKind: 'SUBSCRIPTION',
    requestId: null,
    subscriptionId: 'subscription-1',
    netAmount: { amount: '1200000', currency: 'VND' }
  },
  quantity: { invoice: 12, expected: 10 },
  unitPrice: {
    invoice: { amount: '100000', currency: 'VND' },
    expected: { amount: '100000', currency: 'VND' }
  },
  closure: {
    outcome: 'EXPLAINED',
    reason: 'Two additional seats were verified by Finance.',
    differenceAmount: { amount: '200000', currency: 'VND' },
    closedBy: { employeeId: 'finance-1' },
    closedAt: '2026-12-02T03:00:00Z'
  }
}
const server = setupServer()
let listQueries: Record<string, string>[]
let invoiceListReads: number

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => {
  setAppLanguage('en', false)
  listQueries = []
  invoiceListReads = 0
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json({ data: { roles: ['IT_ADMIN'], employee: { id: 'it-1' } } })),
    http.get('*/api/v1/purchase-invoices', () => {
      invoiceListReads += 1
      return HttpResponse.json({ data: { items: [], pagination: { ...pagination, totalItems: 0, totalPages: 0 } } })
    }),
    http.get('*/api/v1/invoice-discrepancies', ({ request }) => {
      listQueries.push(Object.fromEntries(new URL(request.url).searchParams))
      return HttpResponse.json({ data: { items: [discrepancy], pagination } })
    }),
    http.get('*/api/v1/invoice-discrepancies/difference-1', () => HttpResponse.json({ data: discrepancy })),
    http.get('*/api/v1/purchase-invoices/invoice-1', () =>
      HttpResponse.json({
        data: {
          ...discrepancy.purchaseInvoice,
          state: 'CONFIRMED',
          quantity: 12,
          issuedOn: '2026-12-01',
          submittedBy: { employeeId: 'it-1' },
          paymentSource: 'COMPANY_CARD',
          matchResult: 'PRICE_QUANTITY_EXCEPTION',
          flags: [],
          documents: [],
          exchange: null,
          confirmation: null,
          returned: null,
          returnReason: null,
          resubmittedAsId: null,
          provisioningTaskId: null,
          licenseLotId: null,
          seatPurchaseId: null
        }
      })
    ),
    http.get('*/api/v1/subscriptions/subscription-1', () =>
      HttpResponse.json({
        data: {
          id: 'subscription-1',
          responsibleItAdminEmployeeId: 'it-1'
        }
      })
    )
  )
})

function Location() {
  return <output data-testid='location'>{useLocation().search}</output>
}
function mount(search = '') {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/dashboard/it-admin?tab=purchase-invoices${search}`]}>
        <ItInvoicesView />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>
  )
}
function currentParams() {
  return new URLSearchParams(screen.getByTestId('location').textContent ?? '')
}

it('opens invoice discrepancies inside invoices and preserves server filters while paging', async () => {
  mount('&page=3&state=RETURNED&confirmOverdue=true')
  fireEvent.click(screen.getByRole('button', { name: 'Invoice discrepancies' }))
  await screen.findByText('INV-DIFFERENCE')
  expect(currentParams().get('tab')).toBe('purchase-invoices')
  expect(currentParams().get('view')).toBe('discrepancies')
  expect(listQueries).toEqual([{ page: '1', pageSize: '20', state: 'OPEN' }])
  fireEvent.click(screen.getByRole('combobox', { name: 'Case status' }))
  fireEvent.click(screen.getByRole('option', { name: 'Closed' }))
  await waitFor(() => expect(listQueries.at(-1)).toEqual({ page: '1', pageSize: '20', state: 'CLOSED' }))
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  await waitFor(() => expect(listQueries.at(-1)).toEqual({ page: '2', pageSize: '20', state: 'CLOSED' }))
  expect(currentParams().has('confirmOverdue')).toBe(false)
})

it('reads a case directly without requiring its list page and returns from the original invoice to the case', async () => {
  mount('&view=discrepancies&discrepancyId=difference-1&page=3&discrepancyState=CLOSED')
  await screen.findByText('Two additional seats were verified by Finance.')
  const comparison = screen.getByRole('table', { name: 'Invoice comparison' })
  expect(within(comparison).getByText('12')).toBeInTheDocument()
  expect(within(comparison).getByText('10')).toBeInTheDocument()
  expect(screen.getByText(/Quantity, Expected amount/)).toBeInTheDocument()
  expect(
    screen.getByText('Finance resolves these cases. IT can inspect the evidence and original invoice.')
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Close case' })).not.toBeInTheDocument()
  expect(listQueries).toEqual([])
  expect(invoiceListReads).toBe(0)
  fireEvent.click(screen.getByRole('button', { name: 'View original invoice' }))
  await screen.findByRole('heading', { name: 'INV-DIFFERENCE' })
  expect(currentParams().get('invoiceId')).toBe('invoice-1')
  fireEvent.click(screen.getByRole('button', { name: 'Back to invoices' }))
  await screen.findByText('Two additional seats were verified by Finance.')
  expect(currentParams().get('discrepancyId')).toBe('difference-1')
  fireEvent.click(screen.getByRole('button', { name: 'Back to invoice discrepancies' }))
  await waitFor(() => expect(listQueries.at(-1)).toEqual({ page: '3', pageSize: '20', state: 'CLOSED' }))
})

it('retries a failed discrepancy list and can return to invoice history', async () => {
  let attempts = 0
  server.use(
    http.get('*/api/v1/invoice-discrepancies', () => {
      attempts += 1
      return attempts === 1
        ? HttpResponse.json({ error: { code: 'SERVICE_UNAVAILABLE' } }, { status: 503 })
        : HttpResponse.json({ data: { items: [], pagination: { ...pagination, totalItems: 0, totalPages: 0 } } })
    })
  )
  mount('&view=discrepancies')
  await screen.findByRole('alert')
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  expect(attempts).toBe(2)
  expect(screen.queryByRole('button', { name: 'View discrepancy' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Submitted invoices' }))
  await waitFor(() => expect(invoiceListReads).toBe(1))
  expect(currentParams().get('view')).toBe('history')
})
