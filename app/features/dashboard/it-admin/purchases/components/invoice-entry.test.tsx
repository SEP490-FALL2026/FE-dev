import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { InvoiceEntry } from './invoice-entry'

const previewRequests = vi.fn()
const submitRequests = vi.fn()
const onSubmitted = vi.fn()
const document = {
  id: 'document-1',
  fileName: 'invoice.pdf',
  status: 'PENDING_ATTACH',
  purpose: 'PURCHASE_DOCUMENT'
}
const server = setupServer(
  http.get('*/api/v1/me', () =>
    HttpResponse.json({ success: true, data: { roles: ['IT_ADMIN'], employee: { id: 'it-1' } } })
  ),
  http.get('*/api/v1/departments', () =>
    HttpResponse.json({ success: true, data: { items: [], pagination: { totalPages: 1 } } })
  ),
  http.get('*/api/v1/license-lots/lot-1', () =>
    HttpResponse.json({ success: true, data: { purpose: 'STOCK', responsibleItAdminEmployeeId: 'it-1' } })
  ),
  http.get('*/api/v1/currencies', () => HttpResponse.json({ success: true, data: { items: [] } })),
  http.post('*/api/v1/documents', () =>
    HttpResponse.json({
      success: true,
      data: {
        document,
        upload: {
          url: 'https://storage.example/invoice',
          method: 'PUT',
          headers: {},
          expiresAt: '2099-01-01T00:00:00Z'
        }
      }
    })
  ),
  http.put('https://storage.example/invoice', () => new HttpResponse(null, { status: 200 })),
  http.post('*/api/v1/documents/document-1/complete', () => HttpResponse.json({ success: true, data: { document } })),
  http.get('*/api/v1/documents/document-1', () => HttpResponse.json({ success: true, data: { document } })),
  http.post('*/api/v1/purchase-invoice-readings', () =>
    HttpResponse.json({ error: { code: 'AI.DISABLED' } }, { status: 403 })
  ),
  http.post('*/api/v1/purchase-invoices/preview', async ({ request }) => {
    previewRequests(await request.json())
    return HttpResponse.json({
      success: true,
      data: {
        label: 'NEW_PURCHASE',
        servicePeriodMonth: '2026-12',
        matchResult: 'MATCHED',
        flags: [],
        chargedCostCenter: null,
        commitment: null
      }
    })
  }),
  http.post('*/api/v1/purchase-invoices', async ({ request }) => {
    submitRequests(await request.json())
    return HttpResponse.json({ success: true, messageText: 'Invoice sent to Finance.', data: { id: 'invoice-1' } })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
beforeEach(async () => {
  previewRequests.mockReset()
  submitRequests.mockReset()
  onSubmitted.mockReset()
  await setAppLanguage('en', false)
})

function mount() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <InvoiceEntry link={{ licenseLotId: 'lot-1' }} onBack={vi.fn()} onSubmitted={onSubmitted} />
    </QueryClientProvider>
  )
}

function fillFields(tax = '0') {
  for (const [label, value] of [
    ['Invoice number', 'INV-MANUAL-42'],
    ['Invoice date', '2026-12-04'],
    ['Service month', '2026-12'],
    ['Quantity', '2'],
    ['Original unit price', '125000'],
    ['Amount before tax in Vietnamese dong', '250000'],
    ['Deductible tax in Vietnamese dong', tax],
    ['Non-deductible tax in Vietnamese dong', tax]
  ])
    fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } })
}

async function uploadLast() {
  fireEvent.change(screen.getByLabelText('Invoice document', { exact: true }), {
    target: { files: [new File(['invoice'], 'invoice.pdf', { type: 'application/pdf' })] }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Upload document' }))
  await screen.findByText('invoice.pdf')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Preview invoice' })).toBeEnabled())
}

it('previews the completed invoice with zero taxes after uploading last, then sends only on explicit Finance submission', async () => {
  const success = vi.spyOn(toast, 'success')
  mount()
  fillFields()
  expect(screen.getByRole('button', { name: /Send invoice to Finance|Submit for confirmation/ })).toBeDisabled()
  await uploadLast()
  fireEvent.click(screen.getByRole('button', { name: 'Preview invoice' }))
  await waitFor(() => expect(previewRequests).toHaveBeenCalledTimes(1))
  expect(previewRequests).toHaveBeenCalledWith(
    expect.objectContaining({
      vendorInvoiceNumber: 'INV-MANUAL-42',
      issuedOn: '2026-12-04',
      quantity: 2,
      netAmount: { amount: '250000' },
      deductibleTax: { amount: '0' },
      nonDeductibleTax: { amount: '0' }
    })
  )
  const preview = screen.getByRole('region', { name: 'Review invoice' })
  expect(within(preview).getByText('INV-MANUAL-42')).toBeInTheDocument()
  expect(within(preview).getByText('2026-12-04')).toBeInTheDocument()
  expect(within(preview).getByText('250,000 VND')).toBeInTheDocument()
  expect(within(preview).getByText('125,000 VND')).toBeInTheDocument()
  expect(within(preview).getByText('invoice.pdf')).toBeInTheDocument()
  expect(submitRequests).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Send invoice to Finance' }))
  await waitFor(() => expect(onSubmitted).toHaveBeenCalledWith('invoice-1'))
  expect(success).toHaveBeenCalledWith('Invoice sent to Finance.', expect.anything())
  expect(submitRequests).toHaveBeenCalledWith(
    expect.objectContaining({ documentIds: ['document-1'], vendorInvoiceNumber: 'INV-MANUAL-42' })
  )
})

it('identifies invalid amounts visibly when preview is attempted and recovers after correction', async () => {
  const error = vi.spyOn(toast, 'error')
  mount()
  fillFields('10000')
  fireEvent.change(screen.getByLabelText('Amount before tax in Vietnamese dong', { exact: true }), {
    target: { value: '-1' }
  })
  await uploadLast()
  fireEvent.click(screen.getByRole('button', { name: 'Preview invoice' }))
  expect(previewRequests).not.toHaveBeenCalled()
  expect(screen.getByText('Enter a whole VND amount from 0 to less than 1,000,000,000,000.')).toBeVisible()
  expect(screen.getByLabelText('Amount before tax in Vietnamese dong', { exact: true })).toHaveFocus()
  expect(error).toHaveBeenCalledWith('Check the highlighted invoice fields before previewing.', expect.anything())
  fireEvent.change(screen.getByLabelText('Amount before tax in Vietnamese dong', { exact: true }), {
    target: { value: '250000' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Preview invoice' }))
  await waitFor(() => expect(previewRequests).toHaveBeenCalledTimes(1))
  fireEvent.change(screen.getByLabelText('Invoice number', { exact: true }), { target: { value: 'CHANGED' } })
  expect(screen.queryByRole('region', { name: 'Review invoice' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Send invoice to Finance' })).toBeDisabled()
})

it('accepts zero unit price, goods and taxes without changing their values in preview', async () => {
  mount()
  fillFields()
  fireEvent.change(screen.getByLabelText('Original unit price', { exact: true }), { target: { value: '0' } })
  fireEvent.change(screen.getByLabelText('Amount before tax in Vietnamese dong', { exact: true }), {
    target: { value: '0' }
  })
  await uploadLast()
  fireEvent.click(screen.getByRole('button', { name: 'Preview invoice' }))
  await waitFor(() => expect(previewRequests).toHaveBeenCalledOnce())
  expect(previewRequests).toHaveBeenCalledWith(
    expect.objectContaining({
      unitPriceOriginal: { amount: '0', currency: 'VND' },
      netAmount: { amount: '0' },
      deductibleTax: { amount: '0' },
      nonDeductibleTax: { amount: '0' }
    })
  )
  expect(screen.getByLabelText('Original unit price', { exact: true })).not.toHaveAttribute('aria-invalid', 'true')
  expect(screen.getByRole('button', { name: 'Send invoice to Finance' })).toBeEnabled()
  expect(submitRequests).not.toHaveBeenCalled()
})

it('shows cleared required money and invalid native fields in red before preview, then removes corrected errors', () => {
  mount()
  fillFields()
  const price = screen.getByLabelText('Original unit price', { exact: true })
  fireEvent.change(price, { target: { value: '' } })
  expect(price).toHaveAttribute('aria-invalid', 'true')
  expect(price).toHaveAccessibleDescription(/from 0 to less than/)
  const quantity = screen.getByLabelText('Quantity', { exact: true })
  fireEvent.change(quantity, { target: { value: '0' } })
  fireEvent.blur(quantity)
  expect(quantity).toHaveAttribute('aria-invalid', 'true')
  expect(quantity).toHaveClass('aria-invalid:border-danger')
  expect(quantity).toHaveAccessibleDescription('Check Quantity and enter a valid value before previewing.')
  fireEvent.change(price, { target: { value: '0' } })
  expect(price).not.toHaveAttribute('aria-invalid', 'true')
  expect(quantity).toHaveAttribute('aria-invalid', 'true')
  fireEvent.change(quantity, { target: { value: '1' } })
  expect(quantity).not.toHaveAttribute('aria-invalid', 'true')
})

it('shows the invoice money error on the first blur of an untouched required price', () => {
  mount()
  const price = screen.getByLabelText('Original unit price', { exact: true })
  fireEvent.blur(price)
  expect(price).toHaveAttribute('aria-invalid', 'true')
  expect(price).toHaveAccessibleDescription(
    'Enter a unit price from 0 to less than 1,000,000,000,000 in the invoice currency.'
  )
  expect(
    screen.getByText('Enter a unit price from 0 to less than 1,000,000,000,000 in the invoice currency.')
  ).toHaveClass('text-danger')
})

it('attaches a BE money field rejection to the field and preserves it when another field changes', async () => {
  server.use(
    http.post('*/api/v1/purchase-invoices/preview', () =>
      HttpResponse.json({ error: { code: 'MONEY_OUT_OF_RANGE', details: { field: 'netAmount' } } }, { status: 422 })
    )
  )
  mount()
  fillFields()
  await uploadLast()
  fireEvent.click(screen.getByRole('button', { name: 'Preview invoice' }))
  const amount = screen.getByLabelText('Amount before tax in Vietnamese dong', { exact: true })
  await waitFor(() => expect(amount).toHaveAttribute('aria-invalid', 'true'))
  expect(amount).toHaveClass('border-danger')
  expect(amount).toHaveAccessibleDescription(/outside the range allowed/)
  fireEvent.change(screen.getByLabelText('Invoice number', { exact: true }), { target: { value: 'INV-CHANGED' } })
  expect(amount).toHaveAttribute('aria-invalid', 'true')
  fireEvent.change(amount, { target: { value: '300000' } })
  expect(amount).not.toHaveAttribute('aria-invalid', 'true')
})

it('marks each BE structured validation issue on its own field with a linked error description', async () => {
  server.use(
    http.post('*/api/v1/purchase-invoices/preview', () =>
      HttpResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            details: {
              issues: [{ path: ['body', 'unitPriceOriginal', 'amount'] }, { path: ['netAmount', 'amount'] }]
            }
          }
        },
        { status: 422 }
      )
    )
  )
  mount()
  fillFields()
  await uploadLast()
  fireEvent.click(screen.getByRole('button', { name: 'Preview invoice' }))
  for (const label of ['Original unit price', 'Amount before tax in Vietnamese dong']) {
    const input = screen.getByLabelText(label, { exact: true })
    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'))
    expect(input).toHaveClass('border-danger')
    expect(input).toHaveAccessibleDescription(`Check ${label} and enter a valid value before previewing.`)
  }
})

it('marks negative tax and the excluded ceiling red with descriptions, then clears errors when corrected', async () => {
  mount()
  fillFields()
  await uploadLast()
  const tax = screen.getByLabelText('Deductible tax in Vietnamese dong', { exact: true })
  for (const value of ['-1', '1000000000000']) {
    fireEvent.change(tax, { target: { value } })
    expect(tax).toHaveAttribute('aria-invalid', 'true')
    expect(tax).toHaveClass('border-danger')
    expect(tax).toHaveAccessibleDescription(/less than 1,000,000,000,000/)
    fireEvent.click(screen.getByRole('button', { name: 'Preview invoice' }))
    expect(previewRequests).not.toHaveBeenCalled()
    expect(tax).toHaveFocus()
  }
  fireEvent.change(tax, { target: { value: '0' } })
  expect(tax).not.toHaveAttribute('aria-invalid', 'true')
  fireEvent.click(screen.getByRole('button', { name: 'Preview invoice' }))
  await waitFor(() => expect(previewRequests).toHaveBeenCalledOnce())
})

it('attaches a server money refusal to its input with a visible description', async () => {
  server.use(
    http.post('*/api/v1/purchase-invoices/preview', () =>
      HttpResponse.json(
        {
          error: {
            code: 'MONEY_SCALE_EXCEEDED',
            details: { path: 'unitPriceOriginal.amount' }
          }
        },
        { status: 422 }
      )
    )
  )
  mount()
  fillFields()
  await uploadLast()
  fireEvent.click(screen.getByRole('button', { name: 'Preview invoice' }))
  expect(await screen.findByText('This amount has more decimal places than the invoice currency allows.')).toBeVisible()
  expect(screen.getByLabelText('Original unit price', { exact: true })).toHaveAttribute('aria-invalid', 'true')
  expect(screen.getByRole('button', { name: 'Send invoice to Finance' })).toBeDisabled()
})
