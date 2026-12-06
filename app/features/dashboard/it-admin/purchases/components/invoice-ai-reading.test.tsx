import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { StrictMode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { InvoiceReadingResponseDtoDataReadingPrefill } from '~/shared/api/generated/model/purchase-invoice-readings'
import type { PurchaseInvoiceSubmitBodyDtoLink } from '~/shared/api/generated/model/purchase-invoices'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { InvoiceAiReading } from './invoice-ai-reading'

const server = setupServer()
const document = { id: 'document-1', name: 'invoice.pdf' }
const requestLink = { requestId: 'request-1', provisioningTaskId: 'task-1' }
const prefill: NonNullable<InvoiceReadingResponseDtoDataReadingPrefill> = {
  body: { vendorInvoiceNumber: 'INV-001', netAmount: { amount: '150000' }, paymentSource: 'COMPANY_CARD' },
  cells: {},
  missing: [],
  layout: [],
  lines: [],
  taxes: [],
  exchange: null,
  warnings: []
}
let starts: unknown[]
let reads: string[]

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => {
  setAppLanguage('en', false)
  starts = []
  reads = []
  server.use(
    http.post('*/api/v1/purchase-invoice-readings', async ({ request }) => {
      starts.push(await request.json())
      return HttpResponse.json({ data: { readingId: `reading-${starts.length}`, status: 'PENDING' } }, { status: 202 })
    }),
    http.get('*/api/v1/purchase-invoice-readings/:id', ({ params }) => {
      reads.push(String(params.id))
      return HttpResponse.json({ data: { reading: completed(String(params.id)) } })
    })
  )
})

function completed(id = 'reading-1', extra = {}) {
  return {
    id,
    documentId: document.id,
    status: 'COMPLETED',
    prefill,
    simulated: false,
    textSource: 'PDF_TEXT',
    result: null,
    ...extra
  }
}
function mount(link: PurchaseInvoiceSubmitBodyDtoLink = requestLink, disabled = false, documents = [document]) {
  const apply = vi.fn()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  function tree(nextLink = link, nextDisabled = disabled, nextDocuments = documents) {
    return (
      <QueryClientProvider client={client}>
        <InvoiceAiReading documents={nextDocuments} link={nextLink} disabled={nextDisabled} onApply={apply} />
      </QueryClientProvider>
    )
  }
  const view = render(tree())
  return {
    apply,
    rerender: (nextLink = link, nextDisabled = disabled, nextDocuments = documents) =>
      view.rerender(tree(nextLink, nextDisabled, nextDocuments))
  }
}
async function ready() {
  return screen.findByRole('button', { name: 'Read invoice fields automatically' })
}

it('finishes automatic reading in StrictMode and allows an explicit second reading without duplicate starts', async () => {
  const apply = vi.fn()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <InvoiceAiReading documents={[document]} link={requestLink} disabled={false} onApply={apply} />
      </QueryClientProvider>
    </StrictMode>
  )
  await waitFor(() => expect(apply).toHaveBeenCalledOnce())
  const readAgain = await ready()
  expect(readAgain).toBeEnabled()
  expect(starts).toHaveLength(1)
  fireEvent.click(readAgain)
  await waitFor(() => expect(apply).toHaveBeenCalledTimes(2))
  expect(await ready()).toBeEnabled()
  expect(starts).toHaveLength(2)
})

it.each([
  [requestLink, { documentId: document.id, kind: 'REQUEST', requestId: 'request-1' }],
  [
    { subscriptionId: 'subscription-1', subscriptionLineIds: ['line-1'], seatPurchaseId: 'purchase-1' },
    { documentId: document.id, kind: 'SUBSCRIPTION', subscriptionId: 'subscription-1' }
  ],
  [{ licenseLotId: 'lot-1' }, { documentId: document.id, kind: 'LICENSE_LOT', licenseLotId: 'lot-1' }]
] as const)('new upload auto-starts once with the exact supported reading body for %j', async (link, body) => {
  const view = mount(link as PurchaseInvoiceSubmitBodyDtoLink)
  await waitFor(() => expect(view.apply).toHaveBeenCalledOnce())
  view.rerender(link as PurchaseInvoiceSubmitBodyDtoLink)
  await ready()
  expect(starts).toEqual([body])
  expect(reads).toEqual(['reading-1'])
  expect(view.apply.mock.calls[0][0].patch).toMatchObject({
    number: 'INV-001',
    netAmount: '150000',
    paymentSource: 'COMPANY_CARD'
  })
})

it('disabled controls postpone automatic reading until enabled and never apply suggestions while disabled', async () => {
  const view = mount(requestLink, true)
  expect(await ready()).toBeDisabled()
  expect(starts).toHaveLength(0)
  expect(view.apply).not.toHaveBeenCalled()
  view.rerender(requestLink, false)
  await waitFor(() => expect(view.apply).toHaveBeenCalledOnce())
  expect(starts).toHaveLength(1)
})

it('AI.DISABLED hides the Read button and reports manual entry without retrying automatically', async () => {
  server.use(
    http.post('*/api/v1/purchase-invoice-readings', async ({ request }) => {
      starts.push(await request.json())
      return HttpResponse.json({ error: { code: 'AI.DISABLED' } }, { status: 403 })
    })
  )
  const view = mount()
  await screen.findByText('Automatic invoice reading is currently disabled. Please enter the details manually.')
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  view.rerender()
  expect(starts).toHaveLength(1)
  expect(view.apply).not.toHaveBeenCalled()
})

it('FAILED Re-read invoice creates a new reading and fetches the new id', async () => {
  server.use(
    http.get('*/api/v1/purchase-invoice-readings/:id', ({ params }) => {
      reads.push(String(params.id))
      return HttpResponse.json({
        data: {
          reading:
            params.id === 'reading-1'
              ? completed('reading-1', { status: 'FAILED', prefill: null, errorCode: 'AI.PROVIDER_UNAVAILABLE' })
              : completed(String(params.id))
        }
      })
    })
  )
  const view = mount()
  const retry = await screen.findByRole('button', { name: 'Re-read invoice' })
  expect(starts).toHaveLength(1)
  expect(view.apply).not.toHaveBeenCalled()
  fireEvent.click(retry)
  await waitFor(() => expect(view.apply).toHaveBeenCalledOnce())
  expect(starts).toEqual(
    Array.from({ length: 2 }, () => ({ documentId: document.id, kind: 'REQUEST', requestId: 'request-1' }))
  )
  expect(reads).toEqual(['reading-1', 'reading-2'])
})

it('429 Retry-After disables the Read button until countdown expires and retry is user initiated', async () => {
  server.use(
    http.post('*/api/v1/purchase-invoice-readings', async ({ request }) => {
      starts.push(await request.json())
      return starts.length === 1
        ? HttpResponse.json({ error: { code: 'AI.RATE_LIMITED' } }, { status: 429, headers: { 'Retry-After': '1' } })
        : HttpResponse.json({ data: { readingId: 'reading-retry', status: 'PENDING' } }, { status: 202 })
    })
  )
  const view = mount()
  const countdown = await screen.findByRole('button', {
    name: 'Rate limit reached (20 readings/hour). Please wait 1s or enter manually.'
  })
  expect(countdown).toBeDisabled()
  fireEvent.click(countdown)
  expect(starts).toHaveLength(1)
  const retry = await screen.findByRole('button', { name: 'Read invoice fields automatically' }, { timeout: 2500 })
  expect(retry).toBeEnabled()
  expect(starts).toHaveLength(1)
  fireEvent.click(retry)
  await waitFor(() => expect(view.apply).toHaveBeenCalledOnce())
  expect(starts).toHaveLength(2)
  expect(reads).toEqual(['reading-retry'])
})

it('503 AI.PROVIDER_UNAVAILABLE displays service error and Read explicitly retries once', async () => {
  server.use(
    http.post('*/api/v1/purchase-invoice-readings', async ({ request }) => {
      starts.push(await request.json())
      return starts.length === 1
        ? HttpResponse.json({ error: { code: 'AI.PROVIDER_UNAVAILABLE' } }, { status: 503 })
        : HttpResponse.json({ data: { readingId: 'reading-retry', status: 'PENDING' } }, { status: 202 })
    })
  )
  const view = mount()
  await screen.findByText(
    'The invoice reading service is temporarily unavailable. You can retry later or enter the details manually.'
  )
  expect(starts).toHaveLength(1)
  fireEvent.click(await ready())
  await waitFor(() => expect(view.apply).toHaveBeenCalledOnce())
  expect(starts).toHaveLength(2)
})

it.each([
  [
    { subscriptionId: 'subscription-1' },
    { subscriptionId: 'subscription-2' },
    { documentId: document.id, kind: 'SUBSCRIPTION', subscriptionId: 'subscription-2' }
  ],
  [
    requestLink,
    { requestId: 'request-2', provisioningTaskId: 'task-2' },
    { documentId: document.id, kind: 'REQUEST', requestId: 'request-2' }
  ],
  [
    { subscriptionId: 'subscription-1' },
    requestLink,
    { documentId: document.id, kind: 'REQUEST', requestId: 'request-1' }
  ]
] as const)(
  'target change from %j to %j hides stale review until Read uses the new target',
  async (initial, next, body) => {
    server.use(
      http.get('*/api/v1/purchase-invoice-readings/:id', ({ params }) =>
        HttpResponse.json({ data: { reading: completed(String(params.id), { simulated: true }) } })
      )
    )
    const view = mount(initial as PurchaseInvoiceSubmitBodyDtoLink)
    await screen.findByText('Simulated — not AI')
    await waitFor(() => expect(view.apply).toHaveBeenCalledOnce())
    view.rerender(next as PurchaseInvoiceSubmitBodyDtoLink)
    expect(screen.queryByText('Simulated — not AI')).not.toBeInTheDocument()
    expect(starts).toHaveLength(1)
    expect(view.apply).toHaveBeenCalledOnce()
    fireEvent.click(await ready())
    await waitFor(() => expect(view.apply).toHaveBeenCalledTimes(2))
    expect(starts[1]).toEqual(body)
  }
)

it('line-only selection change keeps the reading context and never sends subscriptionLineIds to reading API', async () => {
  const view = mount({ subscriptionId: 'subscription-1', subscriptionLineIds: ['line-1'] })
  await waitFor(() => expect(view.apply).toHaveBeenCalledOnce())
  view.rerender({ subscriptionId: 'subscription-1', subscriptionLineIds: ['line-2'] })
  await ready()
  expect(starts).toEqual([{ documentId: document.id, kind: 'SUBSCRIPTION', subscriptionId: 'subscription-1' }])
  expect(view.apply).toHaveBeenCalledOnce()
})

it('COMPLETED OCR CHECK suggestions apply prefill.body once and render tax and arithmetic warnings', async () => {
  const suggestion: NonNullable<InvoiceReadingResponseDtoDataReadingPrefill> = {
    ...prefill,
    body: {
      ...prefill.body,
      quantity: 3,
      netAmount: { amount: '222000' },
      nonDeductibleTax: { amount: '22000' },
      link: { subscriptionId: 'subscription-1' },
      subscriptionLineIds: ['line-ai']
    },
    cells: { netAmount: { origin: 'READ', review: 'CHECK', reasons: ['OCR', 'SUM_MISMATCH'] } },
    warnings: ['TAX_TOTAL_MISMATCH'],
    taxes: [
      {
        label: 'VAT',
        ratePercent: '10',
        amountOriginal: '22000',
        amountVnd: '22000',
        deductible: false,
        basis: 'SAFE_DEFAULT',
        review: 'CHECK'
      }
    ]
  }
  server.use(
    http.get('*/api/v1/purchase-invoice-readings/:id', () =>
      HttpResponse.json({
        data: {
          reading: completed('reading-1', {
            textSource: 'OCR',
            prefill: suggestion,
            result: { textTruncated: true, fields: { netAmount: { value: '999999' } } }
          })
        }
      })
    )
  )
  const view = mount({ subscriptionId: 'subscription-1' })
  await screen.findByText('Read from image (OCR) — please verify every field carefully.')
  expect(screen.getByText('The extracted tax amounts do not match the tax total.')).toBeInTheDocument()
  expect(
    screen.getByText(
      'Read taxes are treated as non-deductible. Move any eligible tax to the deductible field after checking the invoice.'
    )
  ).toBeInTheDocument()
  expect(
    screen.getByText('The invoice text was truncated; please verify all amounts against the original file.')
  ).toBeInTheDocument()
  await waitFor(() => expect(view.apply).toHaveBeenCalledOnce())
  expect(view.apply.mock.calls[0][0]).toMatchObject({
    patch: { netAmount: '222000', nonDeductibleTax: '22000', quantity: '3', paymentSource: 'COMPANY_CARD' },
    subscriptionId: 'subscription-1',
    subscriptionLineIds: ['line-ai'],
    cells: suggestion.cells
  })
  view.rerender({ subscriptionId: 'subscription-1' })
  expect(view.apply).toHaveBeenCalledOnce()
})

it('invoice file picker reads the selected earlier document and new uploaded document starts once', async () => {
  server.use(
    http.get('*/api/v1/purchase-invoice-readings/:id', ({ params }) =>
      HttpResponse.json({
        data: {
          reading: completed(String(params.id), { documentId: starts.length === 2 ? 'document-old' : document.id })
        }
      })
    )
  )
  const documents = [{ id: 'document-old', name: 'old.png' }, document]
  const view = mount(requestLink, false, documents)
  await waitFor(() => expect(view.apply).toHaveBeenCalledOnce())
  fireEvent.click(screen.getByRole('combobox', { name: 'Invoice file to read' }))
  fireEvent.click(screen.getByRole('option', { name: 'old.png' }))
  expect(starts).toHaveLength(1)
  fireEvent.click(await ready())
  await waitFor(() => expect(view.apply).toHaveBeenCalledTimes(2))
  expect(starts[1]).toEqual({ documentId: 'document-old', kind: 'REQUEST', requestId: 'request-1' })
  view.rerender(requestLink, false, [...documents, { id: 'document-new', name: 'new.jpeg' }])
  await waitFor(() => expect(starts).toHaveLength(3))
  expect(starts[2]).toEqual({ documentId: 'document-new', kind: 'REQUEST', requestId: 'request-1' })
})

it('unsupported WebP document renders no reading control and makes no reading request', () => {
  const view = mount(requestLink, false, [{ id: 'webp-1', name: 'proof.webp' }])
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(starts).toHaveLength(0)
  expect(view.apply).not.toHaveBeenCalled()
})
