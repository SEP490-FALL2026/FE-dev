import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import type { InvoiceReconciliationResponseDtoDataReconciliationRowsItem } from '~/shared/api/generated/model/purchase-invoices/invoiceReconciliationResponseDtoDataReconciliationRowsItem'
import { PurchaseInvoiceReconciliation } from './components/purchase-invoice-reconciliation'
import { PurchaseInvoiceDetail } from './components/purchase-invoice-detail'

const invoiceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const reads = vi.fn()
const rows: InvoiceReconciliationResponseDtoDataReconciliationRowsItem[] = [
  { field: 'quantity', entered: 3, approved: 2, file: null, mismatch: true, fileMismatch: false },
  {
    field: 'unitPriceOriginal',
    entered: { amount: '9007199254740993.12', currency: 'USD' },
    approved: null,
    file: null,
    mismatch: false,
    fileMismatch: false
  },
  {
    field: 'net',
    entered: { amount: '100', currency: 'VND' },
    approved: null,
    file: null,
    mismatch: false,
    fileMismatch: false
  },
  {
    field: 'deductibleTax',
    entered: { amount: '0', currency: 'VND' },
    approved: null,
    file: null,
    mismatch: false,
    fileMismatch: false
  },
  {
    field: 'nonDeductibleTax',
    entered: { amount: '0', currency: 'VND' },
    approved: null,
    file: null,
    mismatch: false,
    fileMismatch: false
  },
  { field: 'issuedOn', entered: '2026-11-30', approved: null, file: null, mismatch: false, fileMismatch: false },
  { field: 'serviceMonth', entered: '2026-11', approved: null, file: null, mismatch: false, fileMismatch: false }
]
const server = setupServer(
  http.get('*/api/v1/purchase-invoices/:id/reconciliation', ({ params }) => {
    reads(params.id)
    return HttpResponse.json({ success: true, data: { reconciliation: { rows, flags: [] } } })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  reads.mockReset()
  await setAppLanguage('en', false)
})

function mount() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PurchaseInvoiceReconciliation id={invoiceId} />
    </QueryClientProvider>
  )
}

it('loads only when opened and shows backend mismatches, exact money and unavailable values without an empty PDF column', async () => {
  mount()
  expect(reads).not.toHaveBeenCalled()
  const openButton = screen.getByRole('button', { name: 'View comparison' })
  openButton.focus()
  fireEvent.click(openButton)
  const dialog = screen.getByRole('dialog', { name: 'Invoice comparison' })
  const table = await within(dialog).findByRole('table')
  expect(reads).toHaveBeenCalledExactlyOnceWith(invoiceId)
  expect(within(table).queryByRole('columnheader', { name: 'From PDF' })).not.toBeInTheDocument()
  expect(within(table).getByText('Differs from approved')).toBeInTheDocument()
  expect(within(table).getByText(/9,007,199,254,740,993\.12/)).toBeInTheDocument()
  expect(within(table).getAllByText('Not available').length).toBeGreaterThan(0)
  fireEvent.keyDown(dialog, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'View comparison' })).toHaveFocus()
})

it('shows the PDF column and its mismatch only when a file value is present', async () => {
  server.use(
    http.get('*/api/v1/purchase-invoices/:id/reconciliation', () =>
      HttpResponse.json({
        success: true,
        data: {
          reconciliation: {
            rows: rows.map((row) => (row.field === 'quantity' ? { ...row, file: 4, fileMismatch: true } : row)),
            flags: []
          }
        }
      })
    )
  )
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'View comparison' }))
  expect(await screen.findByRole('columnheader', { name: 'From PDF' })).toBeInTheDocument()
  expect(within(screen.getByRole('table')).getByText('Differs from IT entry')).toBeInTheDocument()
})

it('displays the comparison and missing values in Vietnamese', async () => {
  await setAppLanguage('vi', false)
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'Xem đối chiếu' }))
  expect(await screen.findByRole('columnheader', { name: 'Được duyệt / cam kết' })).toBeInTheDocument()
  expect(within(screen.getByRole('table')).getByText('Lệch so với số được duyệt')).toBeInTheDocument()
  expect(screen.getAllByText('Chưa có dữ liệu').length).toBeGreaterThan(0)
})

it('allows retry when the comparison cannot be loaded', async () => {
  let count = 0
  server.use(
    http.get('*/api/v1/purchase-invoices/:id/reconciliation', () => {
      count += 1
      return count === 1
        ? HttpResponse.json({}, { status: 503 })
        : HttpResponse.json({ success: true, data: { reconciliation: { rows, flags: [] } } })
    })
  )
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'View comparison' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
  await waitFor(() => expect(screen.getByRole('table')).toBeInTheDocument())
})

it('opens the comparison saved at confirmation from a confirmed invoice', async () => {
  const amount = { amount: '100', currency: 'VND' }
  server.use(
    http.get('*/api/v1/purchase-invoices/:id', () =>
      HttpResponse.json({
        success: true,
        data: {
          id: invoiceId,
          state: 'CONFIRMED',
          vendorInvoiceNumber: 'INV-001',
          matchResult: 'MATCHED',
          paymentSource: 'COMPANY_CARD',
          linkKind: 'SUBSCRIPTION',
          quantity: 1,
          flags: [],
          documents: [],
          netAmount: amount,
          unitPriceOriginal: amount,
          deductibleTax: { amount: '0', currency: 'VND' },
          nonDeductibleTax: { amount: '0', currency: 'VND' },
          issuedOn: '2026-11-30',
          servicePeriodMonth: '2026-11',
          submittedAt: '2026-11-30T09:00:00Z'
        }
      })
    ),
    http.get('*/api/v1/purchase-invoices/:id/reconciliation', () =>
      HttpResponse.json({ success: true, data: { reconciliation: { rows, flags: [], basis: 'AT_CONFIRMATION' } } })
    )
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PurchaseInvoiceDetail id={invoiceId} onBack={() => {}} />
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'View comparison' }))
  const dialog = screen.getByRole('dialog', { name: 'Invoice comparison' })
  expect(await within(dialog).findByText('Saved at confirmation')).toBeInTheDocument()
  expect(within(dialog).getByRole('table')).toBeInTheDocument()
})
