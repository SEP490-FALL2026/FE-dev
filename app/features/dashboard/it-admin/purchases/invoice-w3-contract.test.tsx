import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { itInvoices } from '~/shared/i18n/locales/en/it-invoices'
import { InvoiceSubscriptionLink } from './components/invoice-subscription-link'
import { InvoiceDetail } from './components/invoice-detail'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
beforeEach(async () => {
  vi.resetAllMocks()
  await setAppLanguage('en', false)
})
function mount(child: React.ReactNode) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {child}
    </QueryClientProvider>
  )
}
const lines = [
  { id: 'line-a', plan: { name: 'Plan A' } },
  { id: 'line-b', plan: { name: 'Plan B' } }
]

it('collects paginated seat purchases and links the chosen purchase instead of the whole subscription period', async () => {
  request.mockImplementation(async (config) =>
    config.url?.endsWith('/me')
      ? { data: { employee: { id: 'it-1' } } }
      : config.url?.endsWith('/subscriptions/sub-1')
        ? { data: { lines, responsibleItAdminEmployeeId: 'it-1' } }
        : { data: { items: [{ seatPurchase: { id: 'purchase-1', code: 'SP-001' } }], pagination: { totalPages: 2 } } }
  )
  const change = vi.fn(),
    ready = vi.fn()
  mount(
    <InvoiceSubscriptionLink link={{ subscriptionId: 'sub-1' }} disabled={false} onChange={change} onReady={ready} />
  )
  await screen.findByRole('option', { name: 'SP-001' })
  await waitFor(() => expect(ready).toHaveBeenLastCalledWith(true))
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'purchase-1' } })
  expect(change).toHaveBeenCalledWith({ subscriptionId: 'sub-1', seatPurchaseId: 'purchase-1' })
  expect(request.mock.calls.filter(([config]) => config.params?.page === 2)).toHaveLength(2)
})

it('uses subscriptionLineIds for a split period invoice', async () => {
  request.mockImplementation(async (config) =>
    config.url?.endsWith('/me')
      ? { data: { employee: { id: 'it-1' } } }
      : config.url?.endsWith('/subscriptions/sub-1')
        ? { data: { lines, responsibleItAdminEmployeeId: 'it-1' } }
        : { data: { items: [], pagination: { totalPages: 1 } } }
  )
  const change = vi.fn()
  mount(
    <InvoiceSubscriptionLink link={{ subscriptionId: 'sub-1' }} disabled={false} onChange={change} onReady={vi.fn()} />
  )
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Plan A' }))
  expect(change).toHaveBeenCalledWith({ subscriptionId: 'sub-1', subscriptionLineIds: ['line-a'] })
})

it.each(['new-owner', 'former-submitter'])(
  'allows subscription invoice resubmission only for the current owner: %s',
  async (actor) => {
    request.mockImplementation(async (config) => {
      if (config.url?.endsWith('/me')) return { data: { employee: { id: actor } } }
      if (config.url?.endsWith('/subscriptions/sub-1')) return { data: { responsibleItAdminEmployeeId: 'new-owner' } }
      return {
        data: {
          id: 'invoice-1',
          state: 'RETURNED',
          linkKind: 'SUBSCRIPTION',
          subscriptionId: 'sub-1',
          licenseLotId: null,
          resubmittedAsId: null,
          submittedBy: { employeeId: 'former-submitter' },
          vendorInvoiceNumber: 'INV-001',
          issuedOn: '2026-11-20',
          servicePeriodMonth: '2026-11',
          quantity: 1,
          netAmount: { amount: '123', currency: 'VND' },
          paymentSource: 'COMPANY_CARD',
          matchResult: 'MATCHED',
          flags: [],
          documents: []
        }
      }
    })
    mount(<InvoiceDetail id='invoice-1' onBack={vi.fn()} onSubmitted={vi.fn()} />)
    await screen.findByRole('heading', { name: 'INV-001' })
    await waitFor(() =>
      expect(request.mock.calls.some(([config]) => config.url?.endsWith('/subscriptions/sub-1'))).toBe(true)
    )
    if (actor === 'new-owner') expect(await screen.findByRole('button', { name: itInvoices.resubmit })).toBeEnabled()
    else expect(screen.queryByRole('button', { name: itInvoices.resubmit })).not.toBeInTheDocument()
  }
)
