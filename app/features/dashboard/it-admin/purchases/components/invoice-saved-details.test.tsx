import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { PurchaseInvoiceResponseDtoData } from '~/shared/api/generated/model/purchase-invoices'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { accessRequest, pageResponse } from '../../../../../../test/fixtures/employee-api'
import { InvoiceDetail } from './invoice-detail'
import { InvoicePreview } from './invoice-preview'

const invoice: NonNullable<PurchaseInvoiceResponseDtoData> = {
  id: 'invoice-1',
  vendorId: 'vendor-1',
  vendorInvoiceNumber: 'INV-SAVED',
  state: 'CONFIRMED',
  linkKind: 'REQUEST',
  requestId: accessRequest.id,
  subscriptionId: null,
  licenseLotId: null,
  provisioningTaskId: null,
  seatPurchaseId: null,
  submittedBy: { employeeId: 'it-1' },
  submittedAt: '2026-12-01T10:00:00Z',
  decidedAt: null,
  decidedBy: null,
  confirmation: null,
  returned: null,
  returnReason: null,
  confirmDueOn: null,
  confirmOverdue: false,
  invoiceId: null,
  servicePeriodMonth: '2026-12',
  issuedOn: '2026-12-01',
  quantity: 2,
  label: 'PERIOD',
  periodIndex: 2,
  periodCount: 6,
  paymentSource: 'COMPANY_CARD',
  netAmount: { amount: '1000000', currency: 'VND' },
  unitPriceOriginal: { amount: '20', currency: 'USD' },
  deductibleTax: { amount: '100000', currency: 'VND' },
  nonDeductibleTax: { amount: '50000', currency: 'VND' },
  chargedCostCenterId: 'cost-center-actual',
  poolExpected: { amount: '1200000', currency: 'VND' },
  poolVariance: { amount: '-200000', currency: 'VND' },
  matchResult: 'MATCHED',
  flags: [],
  documents: [],
  exchange: null,
  resubmissionOfId: 'invoice-before',
  resubmittedAsId: 'invoice-after'
}
const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json({ data: { roles: ['IT_ADMIN'], employee: { id: 'it-1' } } })),
    http.get('*/api/v1/purchase-invoices/invoice-1', () => HttpResponse.json({ data: invoice })),
    http.get('*/api/v1/access-requests/:id', () => HttpResponse.json({ data: { request: accessRequest } })),
    http.get('*/api/v1/evidence-files', () => HttpResponse.json(pageResponse()))
  )
})

function mount(props: Partial<Parameters<typeof InvoiceDetail>[0]> = {}) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <InvoiceDetail id='invoice-1' onBack={() => {}} onSubmitted={() => {}} {...props} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

function value(label: string) {
  return screen.getByText(label, { selector: 'dt' }).parentElement!
}

it('shows the saved original price, taxes, expense allocation and pool variance independently', async () => {
  mount()
  await screen.findByRole('heading', { name: 'INV-SAVED' })
  expect(within(value('Original unit price')).getByText('$20.00')).toBeVisible()
  expect(within(value('Invoice currency')).getByText('USD')).toBeVisible()
  expect(within(value('Deductible tax in Vietnamese dong')).getByText('100,000 VND')).toBeVisible()
  expect(within(value('Non-deductible tax in Vietnamese dong')).getByText('50,000 VND')).toBeVisible()
  expect(within(value('Amount before tax')).getByText('1,000,000 VND')).toBeVisible()
  expect(within(value('Charged cost centre')).getByText('cost-center-actual')).toBeVisible()
  expect(within(value('Expected pool amount')).getByText('1,200,000 VND')).toBeVisible()
  expect(within(value('Pool variance')).getByText('-200,000 VND')).toBeVisible()
  expect(screen.getByText('Paid period')).toBeVisible()
  expect(screen.getByText('Period 2 of 6')).toBeVisible()
  expect(screen.getByText('12-2026')).toBeVisible()
})

it('opens each adjacent invoice in the resubmission chain', async () => {
  const open = vi.fn()
  mount({ onOpenInvoice: open })
  fireEvent.click(await screen.findByRole('button', { name: 'View previous submission' }))
  expect(open).toHaveBeenLastCalledWith('invoice-before')
  fireEvent.click(screen.getByRole('button', { name: 'View resubmitted invoice' }))
  expect(open).toHaveBeenLastCalledWith('invoice-after')
  expect(screen.queryByRole('button', { name: 'Resubmit invoice' })).not.toBeInTheDocument()
})

it('keeps the compatibility callback when opening a previous submission', async () => {
  const submitted = vi.fn()
  mount({ onSubmitted: submitted })
  fireEvent.click(await screen.findByRole('button', { name: 'View previous submission' }))
  expect(submitted).toHaveBeenCalledWith('invoice-before')
})

it('opens the real linked request detail and returns to the same invoice', async () => {
  mount()
  fireEvent.click(await screen.findByRole('button', { name: 'View linked request' }))
  expect(await screen.findByRole('heading', { name: 'Test Software' })).toBeVisible()
  expect(screen.getByText('Development work')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: /Back/ }))
  expect(await screen.findByRole('heading', { name: 'INV-SAVED' })).toBeVisible()
})

it('omits period numbering for renewal and absent source IDs', async () => {
  server.use(
    http.get('*/api/v1/purchase-invoices/invoice-1', () =>
      HttpResponse.json({
        data: {
          ...invoice,
          label: 'RENEWAL',
          linkKind: 'SUBSCRIPTION',
          requestId: null,
          subscriptionId: null,
          resubmissionOfId: null,
          resubmittedAsId: null,
          poolExpected: null,
          poolVariance: null
        }
      })
    )
  )
  mount()
  expect(await screen.findByText('Renewal')).toBeVisible()
  expect(screen.queryByText('Period 2 of 6')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /View linked/ })).not.toBeInTheDocument()
  expect(screen.queryByText('Pool variance')).not.toBeInTheDocument()
})

it('shows ongoing period numbering without inventing zero for omitted legacy monetary fields', async () => {
  server.use(
    http.get('*/api/v1/purchase-invoices/invoice-1', () =>
      HttpResponse.json({
        data: {
          ...invoice,
          periodCount: null,
          unitPriceOriginal: undefined,
          deductibleTax: undefined,
          nonDeductibleTax: undefined,
          chargedCostCenterId: null
        }
      })
    )
  )
  mount()
  expect(await screen.findByText('Period 2')).toBeVisible()
  expect(within(value('Deductible tax in Vietnamese dong')).getByText('—')).toBeVisible()
  expect(within(value('Charged cost centre')).getByText('Not allocated to a cost centre')).toBeVisible()
  expect(screen.queryByText('0 VND')).not.toBeInTheDocument()
})

it('opens the linked subscription summary and returns to the invoice', async () => {
  server.use(
    http.get('*/api/v1/purchase-invoices/invoice-1', () =>
      HttpResponse.json({
        data: { ...invoice, linkKind: 'SUBSCRIPTION', requestId: null, subscriptionId: 'subscription-1' }
      })
    ),
    http.get('*/api/v1/subscriptions/subscription-1', () =>
      HttpResponse.json({
        data: {
          id: 'subscription-1',
          applicationName: 'Subscribed software',
          planName: 'Annual plan',
          workspace: { id: 'workspace-1', name: 'Engineering workspace' },
          responsibleItAdmin: { employeeId: 'it-1', fullName: 'Responsible Administrator', employeeCode: 'IT-1' },
          responsibleItAdminEmployeeId: 'it-1',
          startDate: '2026-01-01',
          endDate: '2026-12-31',
          renewalDate: '2027-01-01'
        }
      })
    )
  )
  mount()
  fireEvent.click(await screen.findByRole('button', { name: 'View linked subscription' }))
  expect(await screen.findByRole('heading', { name: 'Subscribed software' })).toBeVisible()
  expect(screen.getByText('Engineering workspace')).toBeVisible()
  expect(screen.getByText('Responsible Administrator')).toBeVisible()
  expect(screen.getByText('01-01-2027')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Back to invoice' }))
  expect(await screen.findByRole('heading', { name: 'INV-SAVED' })).toBeVisible()
})

it('opens a linked license lot in the real detail component with a return to the invoice', async () => {
  server.use(
    http.get('*/api/v1/purchase-invoices/invoice-1', () =>
      HttpResponse.json({
        data: { ...invoice, linkKind: 'LICENSE_LOT', requestId: null, licenseLotId: 'lot-1' }
      })
    ),
    http.get('*/api/v1/license-lots/lot-1', () =>
      HttpResponse.json({
        data: {
          id: 'lot-1',
          plan: { id: 'lot-plan', name: 'Purchased license lot', keyBinding: null },
          purchasedOn: '2026-11-30',
          purpose: 'STOCK',
          licenseCount: 5,
          assigned: 1,
          free: 4,
          keysInStore: 4,
          grantable: 4,
          unitPrice: { amount: '250000', currency: 'VND' },
          freeValue: { amount: '1000000', currency: 'VND' },
          contract: null,
          workspace: null,
          responsibleItAdminEmployeeId: 'another-it',
          updatedAt: '2026-11-30T10:00:00Z',
          note: 'Purchased for the design team',
          requestId: null,
          invoiceActual: null,
          originalUnitPrice: null
        }
      })
    ),
    http.get('*/api/v1/plans/lot-plan', () => HttpResponse.json({ data: null })),
    http.get('*/api/v1/license-keys', () => HttpResponse.json(pageResponse()))
  )
  mount()
  fireEvent.click(await screen.findByRole('button', { name: 'View linked license lot' }))
  expect(await screen.findByRole('heading', { name: /Purchased license lot/ })).toBeVisible()
  expect(screen.getByText('Purchased for the design team')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Back to invoice' }))
  expect(await screen.findByRole('heading', { name: 'INV-SAVED' })).toBeVisible()
})

it('shows the actual allocation and commitment IDs supplied with a preview', () => {
  render(
    <InvoicePreview
      preview={{
        label: 'PERIOD',
        servicePeriodMonth: '2026-12',
        periodIndex: 2,
        periodCount: null,
        matchResult: 'MATCHED',
        flags: [],
        chargedCostCenter: { id: 'preview-center-id' },
        commitment: { id: 'preview-commitment-id', remaining: { amount: '123000', currency: 'VND' } }
      }}
      body={{
        link: { requestId: accessRequest.id },
        vendorInvoiceNumber: 'PREVIEW',
        issuedOn: '2026-12-01',
        servicePeriodMonth: '2026-12',
        quantity: 2,
        unitPriceOriginal: { amount: '20', currency: 'USD' },
        netAmount: { amount: '1000000' },
        paymentSource: 'COMPANY_CARD'
      }}
      documents={[]}
    />
  )
  expect(within(value('Charged cost centre')).getByText('preview-center-id')).toBeVisible()
  expect(within(value('Commitment')).getByText('preview-commitment-id')).toBeVisible()
  expect(within(value('Remaining committed amount')).getByText('123,000 VND')).toBeVisible()
  expect(screen.getByText('Period 2')).toBeVisible()
})
