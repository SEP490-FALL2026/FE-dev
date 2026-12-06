import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { PurchaseInvoiceDetail } from './components/purchase-invoice-detail'
import { FinancePurchaseInvoicesView } from './views/finance-purchase-invoices-view'

const invoiceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const reads = vi.fn()
const server = setupServer(
  http.get('*/api/v1/purchase-invoices/:id/reconciliation', ({ params }) => {
    reads(params.id)
    return HttpResponse.json({ success: true, data: null })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  reads.mockReset()
  await setAppLanguage('en', false)
})

it.each([
  { state: 'SUBMITTED', linkKind: 'REQUEST', button: 'Open Request' },
  { state: 'CONFIRMED', linkKind: 'SUBSCRIPTION', button: 'Check subscription seats' }
])(
  'shows comparison inputs and opens the linked $linkKind for a $state invoice',
  async ({ state, linkKind, button }) => {
    const amount = { amount: '100', currency: 'VND' }
    const linkedId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    const onSelectTab = vi.fn()
    server.use(
      http.get('*/api/v1/purchase-invoices/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            id: invoiceId,
            state,
            vendorInvoiceNumber: 'INV-001',
            matchResult: 'MATCHED',
            paymentSource: 'COMPANY_CARD',
            linkKind,
            ...(linkKind === 'REQUEST' ? { requestId: linkedId } : { subscriptionId: linkedId }),
            quantity: 8,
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
      )
    )
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <FinancePurchaseInvoicesView itemId={invoiceId} onSelectTab={onSelectTab} />
      </QueryClientProvider>
    )
    expect(await screen.findByRole('heading', { name: 'Invoice INV-001' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'View comparison' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Invoice comparison' })).not.toBeInTheDocument()
    expect(within(screen.getByText('Quantity').parentElement!).getByText('8')).toBeVisible()
    expect(screen.getByText('Unit price on invoice').parentElement).toHaveTextContent('100 VND')
    const linkedButton = screen.getByRole('button', { name: button })
    expect(linkedButton).toHaveTextContent(button)
    expect(screen.queryByRole('button', { name: linkedId })).not.toBeInTheDocument()
    expect(screen.queryByText(linkedId)).not.toBeInTheDocument()
    fireEvent.click(linkedButton)
    if (linkKind === 'REQUEST') {
      expect(onSelectTab).toHaveBeenCalledExactlyOnceWith('request-monitor', { id: linkedId })
    } else {
      expect(onSelectTab).toHaveBeenCalledExactlyOnceWith('saas-cost', {
        id: `subscription:${linkedId}`,
        sourceInvoiceId: invoiceId
      })
    }
    expect(reads).not.toHaveBeenCalled()
  }
)

it('requests an email code and sends the signed statement with the six-digit code', async () => {
  const amount = { amount: '100', currency: 'VND' }
  const submit = vi.fn()
  const requestCode = vi.fn()
  const challengeId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  server.use(
    http.get('*/api/v1/purchase-invoices/:id', () =>
      HttpResponse.json({
        success: true,
        data: {
          id: invoiceId,
          state: submit.mock.calls.length ? 'CONFIRMED' : 'SUBMITTED',
          vendorInvoiceNumber: 'INV-OTP',
          matchResult: 'MATCHED',
          paymentSource: 'COMPANY_CARD',
          linkKind: 'SUBSCRIPTION',
          flags: [],
          documents: [],
          netAmount: amount,
          unitPriceOriginal: amount,
          nonDeductibleTax: { amount: '0', currency: 'VND' },
          servicePeriodMonth: '2026-11',
          issuedOn: '2026-11-30',
          submittedAt: '2026-11-30T09:00:00Z'
        }
      })
    ),
    http.post('*/api/v1/purchase-invoices/:id/confirmation-challenges', ({ params }) => {
      requestCode(params.id)
      return HttpResponse.json(
        {
          success: true,
          data: {
            challengeId,
            expiresAt: new Date(Date.now() + 600_000).toISOString(),
            resendAvailableAt: new Date(Date.now() + 60_000).toISOString(),
            sentTo: 'f***@example.com',
            statement: { version: 'PI-SIGN-1', text: 'Statement supplied by the server' }
          }
        },
        { status: 201 }
      )
    }),
    http.post('*/api/v1/purchase-invoices/:id/confirmation', async ({ request }) => {
      submit(await request.json())
      return HttpResponse.json({ success: true, data: null }, { status: 201 })
    })
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PurchaseInvoiceDetail id={invoiceId} onBack={() => {}} />
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Sign and release' }))
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByRole('button', { name: 'Sign' })).toBeDisabled()
  fireEvent.click(dialog.getByRole('button', { name: 'Send code' }))
  await dialog.findByText('Statement supplied by the server')
  expect(requestCode).toHaveBeenCalledExactlyOnceWith(invoiceId)
  expect(dialog.getByRole('button', { name: /Resend code/ })).toBeDisabled()
  fireEvent.change(dialog.getByRole('textbox', { name: /Email code/ }), { target: { value: '012345' } })
  expect(dialog.getByRole('button', { name: 'Sign' })).toBeDisabled()
  fireEvent.click(dialog.getByRole('checkbox', { name: 'Statement supplied by the server' }))
  fireEvent.click(dialog.getByRole('button', { name: 'Sign' }))
  await waitFor(() =>
    expect(submit).toHaveBeenCalledExactlyOnceWith({
      challengeId,
      code: '012345',
      statementVersion: 'PI-SIGN-1',
      statementAccepted: true
    })
  )
})
