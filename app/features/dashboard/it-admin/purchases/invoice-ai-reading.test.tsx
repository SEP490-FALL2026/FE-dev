import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { InvoiceAiReading } from './components/invoice-ai-reading'

let readingBody: unknown = null
const server = setupServer(
  http.post('*/api/v1/purchase-invoice-readings', async ({ request }) => {
    readingBody = await request.json()
    return HttpResponse.json({ data: { readingId: 'read-1', status: 'PENDING' } }, { status: 202 })
  }),
  http.get('*/api/v1/purchase-invoice-readings/read-1', () =>
    HttpResponse.json({
      data: {
        reading: {
          id: 'read-1',
          documentId: 'doc-pdf',
          status: 'COMPLETED',
          simulated: true,
          errorCode: null,
          result: {
            fields: {
              vendorInvoiceNumber: { status: 'VERIFIED', value: 'INV-2026-88' },
              issuedOn: { status: 'VERIFIED', value: '2026-12-01' },
              servicePeriodMonth: { status: 'NEEDS_CHECK', value: '2026-12' },
              quantity: { status: 'VERIFIED', value: 5 },
              unitPriceOriginal: { status: 'VERIFIED', value: '200000' },
              currency: { status: 'VERIFIED', value: 'VND' },
              netAmount: { status: 'VERIFIED', value: '1000000' },
              deductibleTax: { status: 'MANUAL_ONLY', value: null },
              nonDeductibleTax: { status: 'MANUAL_ONLY', value: null },
              paymentSource: { status: 'MANUAL_ONLY', value: null }
            },
            lines: [
              {
                description: { status: 'VERIFIED', value: 'Design Pro — Monthly' },
                quantity: { status: 'VERIFIED', value: 5 },
                unitPrice: { status: 'VERIFIED', value: '200000' },
                amount: { status: 'VERIFIED', value: '1000000' },
                period: { status: 'VERIFIED', value: '2026-12' },
                subscriptionLineId: 'line-1'
              }
            ],
            checks: ['TOTAL_MISMATCH'],
            textTruncated: false
          }
        }
      }
    })
  )
)

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  readingBody = null
  await setAppLanguage('en', false)
})

function wrap(ui: React.ReactElement) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {ui}
    </QueryClientProvider>
  )
}

it('auto-fills only VERIFIED fields, flags NEEDS_CHECK, renders line items and simulated badge', async () => {
  const onApply = vi.fn()
  wrap(
    <InvoiceAiReading
      documents={[{ id: 'doc-pdf', name: 'vendor-invoice.pdf' }]}
      link={{ subscriptionId: 'sub-1' }}
      disabled={false}
      onApply={onApply}
    />
  )
  fireEvent.click(screen.getByRole('button', { name: 'Read invoice fields automatically' }))
  await waitFor(() => expect(onApply).toHaveBeenCalledTimes(1))
  expect(readingBody).toEqual({ documentId: 'doc-pdf', kind: 'SUBSCRIPTION', subscriptionId: 'sub-1' })
  // servicePeriodMonth is NEEDS_CHECK so it must NOT be auto-filled
  expect(onApply).toHaveBeenCalledWith({
    number: 'INV-2026-88',
    issuedOn: '2026-12-01',
    quantity: '5',
    unitPrice: '200000',
    currency: 'VND',
    netAmount: '1000000'
  })
  expect(screen.getByText('Simulated — not AI')).toBeInTheDocument()
  expect(screen.getByText(/Service month/i)).toBeInTheDocument()
  expect(screen.getByText('Total amount does not match net amount plus tax.')).toBeInTheDocument()
  expect(screen.getByText('Design Pro — Monthly')).toBeInTheDocument()
})

it('hides action button and shows disabled notice on 403 AI.DISABLED', async () => {
  server.use(
    http.post('*/api/v1/purchase-invoice-readings', () =>
      HttpResponse.json({ success: false, error: { code: 'AI.DISABLED', message: 'Off' } }, { status: 403 })
    )
  )
  wrap(
    <InvoiceAiReading
      documents={[{ id: 'doc-pdf', name: 'vendor-invoice.pdf' }]}
      link={{ requestId: 'req-1' }}
      disabled={false}
      onApply={() => {}}
    />
  )
  fireEvent.click(screen.getByRole('button', { name: 'Read invoice fields automatically' }))
  expect(await screen.findByText(/currently disabled/i)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Read invoice fields automatically' })).not.toBeInTheDocument()
})

it('maps 429 AI.RATE_LIMITED and 422 INVOICE_READING.FILE_TOO_LARGE cleanly', async () => {
  server.use(
    http.post('*/api/v1/purchase-invoice-readings', () =>
      HttpResponse.json({ success: false, error: { code: 'AI.RATE_LIMITED', message: 'Limit' } }, { status: 429 })
    )
  )
  wrap(
    <InvoiceAiReading
      documents={[{ id: 'doc-pdf', name: 'vendor-invoice.pdf' }]}
      link={{ requestId: 'req-1' }}
      disabled={false}
      onApply={() => {}}
    />
  )
  fireEvent.click(screen.getByRole('button', { name: 'Read invoice fields automatically' }))
  expect(await screen.findByText(/20 invoice readings per hour/i)).toBeInTheDocument()

  server.use(
    http.post('*/api/v1/purchase-invoice-readings', () =>
      HttpResponse.json(
        { success: false, error: { code: 'INVOICE_READING.FILE_TOO_LARGE', message: 'Too large' } },
        { status: 422 }
      )
    )
  )
  fireEvent.click(screen.getByRole('button', { name: 'Read invoice fields automatically' }))
  expect(await screen.findByText(/5 MiB limit/i)).toBeInTheDocument()
})

it('skips quantity and unitPrice for multi-line invoices and never auto-fills manual-only fields', async () => {
  server.use(
    http.get('*/api/v1/purchase-invoice-readings/read-1', () =>
      HttpResponse.json({
        data: {
          reading: {
            id: 'read-1',
            documentId: 'doc-pdf',
            status: 'COMPLETED',
            simulated: false,
            errorCode: null,
            result: {
              fields: {
                vendorInvoiceNumber: { status: 'VERIFIED', value: 'INV-MULTI' },
                issuedOn: { status: 'VERIFIED', value: '2026-12-01' },
                servicePeriodMonth: { status: 'VERIFIED', value: '2026-12' },
                quantity: { status: 'VERIFIED', value: 10 },
                unitPriceOriginal: { status: 'VERIFIED', value: '100000' },
                currency: { status: 'VERIFIED', value: 'VND' },
                netAmount: { status: 'VERIFIED', value: '1500000' },
                deductibleTax: { status: 'VERIFIED', value: '100000' },
                nonDeductibleTax: { status: 'VERIFIED', value: '50000' },
                paymentSource: { status: 'VERIFIED', value: 'IT_ADVANCE' }
              },
              lines: [
                {
                  description: { status: 'VERIFIED', value: 'Line A' },
                  quantity: { status: 'VERIFIED', value: 5 },
                  unitPrice: { status: 'VERIFIED', value: '100000' },
                  amount: { status: 'VERIFIED', value: '500000' },
                  period: { status: 'VERIFIED', value: '2026-12' },
                  subscriptionLineId: 'line-1'
                },
                {
                  description: { status: 'VERIFIED', value: 'Line B' },
                  quantity: { status: 'VERIFIED', value: 5 },
                  unitPrice: { status: 'VERIFIED', value: '200000' },
                  amount: { status: 'VERIFIED', value: '1000000' },
                  period: { status: 'VERIFIED', value: '2026-12' },
                  subscriptionLineId: 'line-2'
                }
              ],
              checks: [],
              textTruncated: false
            }
          }
        }
      })
    )
  )
  const onApply = vi.fn()
  wrap(
    <InvoiceAiReading
      documents={[{ id: 'doc-pdf', name: 'vendor-invoice.pdf' }]}
      link={{ subscriptionId: 'sub-1' }}
      disabled={false}
      onApply={onApply}
    />
  )
  fireEvent.click(screen.getByRole('button', { name: 'Read invoice fields automatically' }))
  await waitFor(() => expect(onApply).toHaveBeenCalledTimes(1))
  expect(onApply).toHaveBeenCalledWith({
    number: 'INV-MULTI',
    issuedOn: '2026-12-01',
    month: '2026-12',
    currency: 'VND',
    netAmount: '1500000'
  })
})
