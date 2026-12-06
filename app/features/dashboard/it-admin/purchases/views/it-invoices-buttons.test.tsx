import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItInvoicesView } from './it-invoices-view'

const server = setupServer()
const pagination = { page: 1, pageSize: 20, totalItems: 41, totalPages: 3 }
const invoice = {
  id: 'invoice-1',
  vendorInvoiceNumber: 'INV-RETURNED',
  state: 'RETURNED',
  linkKind: 'REQUEST',
  requestId: 'request-1',
  provisioningTaskId: 'task-1',
  subscriptionId: null,
  licenseLotId: null,
  seatPurchaseId: null,
  submittedBy: { employeeId: 'it-1' },
  servicePeriodMonth: '2026-12',
  issuedOn: '2026-12-01',
  quantity: 2,
  netAmount: { amount: '200000', currency: 'VND' },
  unitPriceOriginal: { amount: '100000', currency: 'VND' },
  paymentSource: 'COMPANY_CARD',
  matchResult: 'MATCHED',
  flags: [],
  documents: [],
  exchange: null,
  confirmation: null,
  returned: null,
  returnReason: 'Please correct the invoice.',
  resubmittedAsId: null,
  confirmDueOn: '2026-12-04',
  confirmOverdue: true
}
const subscription = {
  id: 'subscription-1',
  applicationName: 'Team app',
  planName: 'Team plan',
  responsibleItAdminEmployeeId: 'it-1',
  lines: [{ id: 'line-1', plan: { id: 'plan-1', name: 'Team plan' } }]
}
let listQueries: Record<string, string>[]
let missingQueries: Record<string, string>[]
let subscriptionQueries: Record<string, string>[]
let reads: string[]

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => {
  setAppLanguage('en', false)
  listQueries = []
  missingQueries = []
  subscriptionQueries = []
  reads = []
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json({ data: { roles: ['IT_ADMIN'], employee: { id: 'it-1' } } })),
    http.get('*/api/v1/purchase-invoices', ({ request }) => {
      listQueries.push(Object.fromEntries(new URL(request.url).searchParams))
      return HttpResponse.json({ data: { items: [invoice], pagination } })
    }),
    http.get('*/api/v1/purchase-invoices/missing-periods', ({ request }) => {
      missingQueries.push(Object.fromEntries(new URL(request.url).searchParams))
      return HttpResponse.json({
        data: {
          items: [
            {
              linkKind: 'SUBSCRIPTION',
              subscriptionId: 'subscription-1',
              requestId: null,
              servicePeriodMonth: '2026-12',
              dueDate: '2026-12-05',
              plan: { applicationName: 'Team app', planName: 'Team plan' },
              department: null
            }
          ],
          pagination
        }
      })
    }),
    http.get('*/api/v1/subscriptions', ({ request }) => {
      subscriptionQueries.push(Object.fromEntries(new URL(request.url).searchParams))
      return HttpResponse.json({ data: { items: [subscription], pagination } })
    }),
    http.get('*/api/v1/license-lots', () => HttpResponse.json({ data: { items: [], pagination } })),
    http.get('*/api/v1/subscriptions/:id', ({ params }) => {
      reads.push(`subscription:${params.id}`)
      return HttpResponse.json({ data: subscription })
    }),
    http.get('*/api/v1/subscription-lines/line-1/seat-changes', () =>
      HttpResponse.json({ data: { items: [], pagination: { ...pagination, totalPages: 1 } } })
    ),
    http.get('*/api/v1/purchase-invoices/invoice-1', () => {
      reads.push('invoice:invoice-1')
      return HttpResponse.json({ data: invoice })
    }),
    http.get('*/api/v1/access-requests/:id', ({ params }) => {
      reads.push(`request:${params.id}`)
      return HttpResponse.json({ data: { request: { department: { id: 'department-1' } } } })
    }),
    http.get('*/api/v1/departments', () =>
      HttpResponse.json({
        data: {
          items: [{ id: 'department-1', itAdmin: { usable: true, employeeId: 'it-1' } }],
          pagination: { ...pagination, totalPages: 1 }
        }
      })
    ),
    http.get('*/api/v1/currencies', () => HttpResponse.json({ data: { items: [] } }))
  )
})

function Location() {
  const location = useLocation()
  return <output data-testid='location'>{location.search}</output>
}
function mount(search = '') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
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
async function chooseDeadline(option: string) {
  fireEvent.click(screen.getByRole('combobox', { name: 'Confirmation deadline' }))
  fireEvent.click(screen.getByRole('option', { name: option }))
}

it.each([
  ['Overdue', 'true'],
  ['Within deadline', 'false']
] as const)(
  'confirmation deadline %s forces SUBMITTED and resets pagination with exact filter query',
  async (label, value) => {
    mount('&page=3&state=RETURNED')
    await screen.findByText('INV-RETURNED')
    expect(screen.getByText(/Confirmation overdue since the .* deadline/)).toBeInTheDocument()
    await chooseDeadline(label)
    await waitFor(() =>
      expect(listQueries.at(-1)).toEqual({ page: '1', pageSize: '20', state: 'SUBMITTED', confirmOverdue: value })
    )
    expect(currentParams().get('page')).toBe('1')
    expect(currentParams().get('confirmOverdue')).toBe(value)
    expect(screen.getByRole('button', { name: 'Awaiting Finance confirmation' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
  }
)

it.each([
  ['All statuses', undefined],
  ['Awaiting Finance confirmation', 'SUBMITTED'],
  ['Confirmed by Finance', 'CONFIRMED'],
  ['Returned for correction', 'RETURNED']
] as const)('status button %s clears overdue filter and resets page', async (label, state) => {
  mount('&page=2&confirmOverdue=true&state=SUBMITTED')
  await screen.findByText('INV-RETURNED')
  fireEvent.click(screen.getByRole('button', { name: label }))
  await waitFor(() => expect(listQueries.at(-1)).toEqual({ page: '1', pageSize: '20', ...(state ? { state } : {}) }))
  expect(currentParams().has('confirmOverdue')).toBe(false)
})

it('Next page preserves confirmation deadline filter in the generated HTTP query', async () => {
  mount('&confirmOverdue=true&state=SUBMITTED')
  await screen.findByText('INV-RETURNED')
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  await waitFor(() =>
    expect(listQueries.at(-1)).toEqual({ page: '2', pageSize: '20', state: 'SUBMITTED', confirmOverdue: 'true' })
  )
})

it('missing-period tab fetches only the missing-period source and opens a subscription invoice with its service month', async () => {
  mount('&page=2')
  await screen.findByText('INV-RETURNED')
  fireEvent.click(screen.getByRole('button', { name: 'Periods missing invoices' }))
  await screen.findByText('Team app · Team plan')
  expect(missingQueries).toEqual([{ page: '1', pageSize: '20' }])
  fireEvent.click(screen.getByRole('button', { name: 'Submit invoice' }))
  await screen.findByRole('heading', { name: 'Submit invoice' })
  expect(screen.getByLabelText('Service month', { exact: true })).toHaveValue('2026-12')
  await waitFor(() => expect(reads).toContain('subscription:subscription-1'))
  expect(screen.getByRole('button', { name: 'Send invoice to Finance' })).toBeDisabled()
})

it('missing request-period Submit invoice opens the real entry using requestId and due service month', async () => {
  server.use(
    http.get('*/api/v1/purchase-invoices/missing-periods', () =>
      HttpResponse.json({
        data: {
          items: [
            {
              linkKind: 'REQUEST',
              requestId: 'request-missing',
              subscriptionId: null,
              servicePeriodMonth: '2026-11',
              dueDate: '2026-12-01',
              plan: { applicationName: 'Request app', planName: 'Request plan' },
              department: { name: 'Engineering' }
            }
          ],
          pagination
        }
      })
    )
  )
  mount('&view=missing')
  await screen.findByText('Request app · Request plan')
  fireEvent.click(screen.getByRole('button', { name: 'Submit invoice' }))
  await screen.findByRole('heading', { name: 'Submit invoice' })
  expect(screen.getByLabelText('Service month', { exact: true })).toHaveValue('2026-11')
  await waitFor(() => expect(reads).toContain('request:request-missing'))
})

it('New subscription invoice fetches ACTIVE mine subscriptions and opens its actual invoice entry', async () => {
  mount('&page=2')
  await screen.findByText('INV-RETURNED')
  fireEvent.click(screen.getByRole('button', { name: 'New subscription invoice' }))
  await screen.findByText('Team app · Team plan')
  expect(subscriptionQueries).toEqual([{ page: '1', pageSize: '20', status: 'ACTIVE', mine: 'true' }])
  fireEvent.click(screen.getByRole('button', { name: 'Submit invoice' }))
  await screen.findByRole('heading', { name: 'Submit invoice' })
  await screen.findByLabelText('Linked seat purchase')
  expect(reads).toContain('subscription:subscription-1')
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await screen.findByText('Team app · Team plan')
  expect(screen.queryByRole('heading', { name: 'Submit invoice' })).not.toBeInTheDocument()
})

it('new license-lot invoice opener disables unrelated stock lot and opens the responsible lot', async () => {
  const lots = [
    {
      id: 'lot-mine',
      plan: { name: 'Mine lot' },
      purchasedOn: '2026-12-01',
      purpose: 'STOCK',
      responsibleItAdminEmployeeId: 'it-1'
    },
    {
      id: 'lot-other',
      plan: { name: 'Other lot' },
      purchasedOn: '2026-12-01',
      purpose: 'STOCK',
      responsibleItAdminEmployeeId: 'it-other'
    }
  ]
  server.use(
    http.get('*/api/v1/license-lots', () => HttpResponse.json({ data: { items: lots, pagination } })),
    http.get('*/api/v1/license-lots/lot-mine', () => {
      reads.push('lot:lot-mine')
      return HttpResponse.json({ data: lots[0] })
    })
  )
  mount('&view=new')
  const other = (await screen.findByText(/Other lot/)).closest('article')!
  expect(within(other).getByRole('button', { name: 'Submit invoice' })).toBeDisabled()
  const mine = screen.getByText(/Mine lot/).closest('article')!
  await waitFor(() => expect(within(mine).getByRole('button', { name: 'Submit invoice' })).toBeEnabled())
  fireEvent.click(within(mine).getByRole('button', { name: 'Submit invoice' }))
  await screen.findByRole('heading', { name: 'Submit invoice' })
  await waitFor(() => expect(reads).toContain('lot:lot-mine'))
})

it('View invoice fetches detail and eligible returned invoice Resubmit opens a fresh-document form with prior values', async () => {
  mount()
  await screen.findByText('INV-RETURNED')
  fireEvent.click(screen.getByRole('button', { name: 'View invoice' }))
  await screen.findByRole('heading', { name: 'INV-RETURNED' })
  expect(currentParams().get('invoiceId')).toBe('invoice-1')
  expect(reads).toContain('invoice:invoice-1')
  fireEvent.click(await screen.findByRole('button', { name: 'Resubmit invoice' }))
  await screen.findByRole('heading', { name: 'Resubmit invoice' })
  expect(screen.getByLabelText('Invoice number', { exact: true })).toHaveValue('INV-RETURNED')
  expect(screen.getByLabelText('Service month', { exact: true })).toHaveValue('2026-12')
  expect(screen.getByLabelText('Invoice document', { exact: true })).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Send invoice to Finance' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await screen.findByRole('heading', { name: 'INV-RETURNED' })
  fireEvent.click(screen.getByRole('button', { name: 'Back to invoices' }))
  await screen.findByRole('button', { name: 'View invoice' })
  expect(currentParams().has('invoiceId')).toBe(false)
})

it.each(['other-submitter', 'already-resubmitted'] as const)(
  'returned invoice %s does not expose the Resubmit opener',
  async (scenario) => {
    server.use(
      http.get('*/api/v1/purchase-invoices/invoice-1', () =>
        HttpResponse.json({
          data: {
            ...invoice,
            ...(scenario === 'other-submitter'
              ? { submittedBy: { employeeId: 'it-other' } }
              : { resubmittedAsId: 'invoice-new' })
          }
        })
      )
    )
    mount('&invoiceId=invoice-1')
    await screen.findByRole('heading', { name: 'INV-RETURNED' })
    expect(screen.queryByRole('button', { name: 'Resubmit invoice' })).not.toBeInTheDocument()
  }
)
