import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useNavigate } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItInvoicesView } from './views/it-invoices-view'
import { notificationTarget } from '~/entities/notification/notification-target'
import type { NotificationListResponseDtoDataItemsItem } from '~/shared/api/generated/model'

const server = setupServer(
  http.get('*/api/v1/departments', () => HttpResponse.json({ data: { items: [], pagination: { totalPages: 1 } } })),
  http.get('*/api/v1/me', () => HttpResponse.json({ data: { employee: { id: 'it' }, roles: ['IT_ADMIN'] } })),
  http.get('*/api/v1/currencies', () => HttpResponse.json({ data: { items: [] } })),
  http.get('*/api/v1/subscriptions/:id', () =>
    HttpResponse.json({
      data: {
        id: 'sub',
        responsibleItAdminEmployeeId: 'it',
        lines: [{ id: 'line', plan: { name: 'Team' } }]
      }
    })
  ),
  http.get('*/api/v1/subscription-lines/:id/seat-changes', () =>
    HttpResponse.json({
      data: {
        items: [{ seatPurchase: { id: 'purchase', code: 'MUA-000001' } }],
        pagination: { totalPages: 1 }
      }
    })
  ),
  http.get('*/api/v1/license-lots/:id', () =>
    HttpResponse.json({
      data: {
        id: 'lot',
        purpose: 'STOCK',
        responsibleItAdminEmployeeId: 'other'
      }
    })
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
})
function Navigation() {
  const navigate = useNavigate()
  const label = 'Change source'
  return <button onClick={() => navigate('?view=new&licenseLotId=lot')}>{label}</button>
}
function mount(url: string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <Navigation />
        <ItInvoicesView />
      </MemoryRouter>
    </QueryClientProvider>
  )
}
it('prefills the exact seat purchase and month from the URL', async () => {
  mount('/?view=new&subscriptionId=sub&seatPurchaseId=purchase&servicePeriodMonth=2026-12')
  expect(await screen.findByRole('option', { name: 'MUA-000001' })).toBeInTheDocument()
  expect(screen.getByLabelText('Linked seat purchase')).toHaveValue('purchase')
  expect(screen.getByLabelText('Service month')).toHaveValue('2026-12')
})
it('changes source without retaining the previous invoice draft or ownership', async () => {
  mount('/?view=new&subscriptionId=sub')
  await screen.findByRole('option', { name: 'MUA-000001' })
  fireEvent.change(screen.getByLabelText('Invoice number'), { target: { value: 'OLD-DRAFT' } })
  fireEvent.click(screen.getByRole('button', { name: 'Change source' }))
  expect(await screen.findByText(/Only the responsible IT administrator/)).toBeInTheDocument()
  expect(screen.getByLabelText('Invoice number')).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Preview invoice' })).toBeDisabled()
})
const invoiceId = '11111111-1111-4111-8111-111111111111'
it.each([false, true])('opens an IT invoice notification as an invoice, server target=%s', (serverTarget) => {
  const notification = {
    id: 'notification',
    title: '',
    message: '',
    createdAt: '2026-12-01T00:00:00Z',
    readAt: null,
    code: 'PURCHASE_INVOICE_RETURNED',
    params: {},
    subject: { type: 'PURCHASE_INVOICE', id: invoiceId },
    ...(serverTarget ? { target: { operationId: 'purchaseInvoiceGet', pathParams: { id: invoiceId } } } : {})
  } as NotificationListResponseDtoDataItemsItem
  expect(notificationTarget(notification, 'it-admin')).toEqual({ tab: 'purchase-invoices', params: { invoiceId } })
})
