import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItInvoicesView } from './it-invoices-view'
import { invoiceTask, taskFor, taskId, taskPagination } from './invoice-task.test-utils'
import { getInvoiceTaskGetQueryKey } from '~/shared/api/generated/operations/invoice-tasks/invoice-task-get'
import { getInvoiceTaskListQueryKey } from '~/shared/api/generated/operations/invoice-tasks/invoice-task-list'
import { getItAdminDashboardGetQueryKey } from '~/shared/api/generated/operations/dashboards/it-admin-dashboard-get'

const server = setupServer()
let task = invoiceTask
let queries: Record<string, string>[]
let reads: string[]

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
  task = invoiceTask
  queries = []
  reads = []
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json({ data: { roles: ['IT_ADMIN'], employee: { id: 'it-1' } } })),
    http.get('*/api/v1/purchase-invoices', () =>
      HttpResponse.json({ data: { items: [], pagination: taskPagination } })
    ),
    http.get('*/api/v1/invoice-tasks', ({ request }) => {
      queries.push(Object.fromEntries(new URL(request.url).searchParams))
      return HttpResponse.json({ data: { items: [task], pagination: taskPagination } })
    }),
    http.get('*/api/v1/invoice-tasks/:id', ({ params }) => {
      reads.push(`task:${params.id}`)
      return HttpResponse.json({ data: task })
    }),
    http.get('*/api/v1/subscriptions/subscription-1', () => {
      reads.push('subscription:subscription-1')
      return HttpResponse.json({
        data: {
          id: 'subscription-1',
          responsibleItAdminEmployeeId: 'it-1',
          lines: [{ id: 'line-1', plan: { id: 'plan-1', name: 'Team plan' } }]
        }
      })
    }),
    http.get('*/api/v1/subscription-lines/line-1/seat-changes', () =>
      HttpResponse.json({ data: { items: [], pagination: { ...taskPagination, totalPages: 1 } } })
    ),
    http.get('*/api/v1/access-requests/request-1', () => {
      reads.push('request:request-1')
      return HttpResponse.json({ data: { request: { department: { id: 'department-1' } } } })
    }),
    http.get('*/api/v1/departments', () =>
      HttpResponse.json({
        data: {
          items: [{ id: 'department-1', itAdmin: { employeeId: 'it-1', usable: true } }],
          pagination: { ...taskPagination, totalPages: 1 }
        }
      })
    ),
    http.get('*/api/v1/license-lots/lot-1', () => {
      reads.push('lot:lot-1')
      return HttpResponse.json({ data: { id: 'lot-1', purpose: 'STOCK', responsibleItAdminEmployeeId: 'it-1' } })
    }),
    http.get('*/api/v1/currencies', () => HttpResponse.json({ data: { items: [] } }))
  )
})
function Location() {
  return <output data-testid='location'>{useLocation().search}</output>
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
  return client
}
function params() {
  return new URLSearchParams(screen.getByTestId('location').textContent ?? '')
}
function choose(label: string, value: string) {
  fireEvent.click(screen.getByRole('combobox', { name: label }))
  fireEvent.click(screen.getByRole('option', { name: value }))
}

it('opens tasks inside invoices with default OPEN query and pages server-side with filters', async () => {
  mount('&page=3&state=RETURNED&confirmOverdue=true')
  fireEvent.click(screen.getByRole('button', { name: 'Invoices to submit' }))
  await screen.findByText('Task app · Team plan')
  expect(params().get('tab')).toBe('purchase-invoices')
  expect(queries).toEqual([{ page: '1', pageSize: '20', state: 'OPEN' }])
  choose('Task source', 'License lots')
  await waitFor(() =>
    expect(queries.at(-1)).toEqual({ page: '1', pageSize: '20', state: 'OPEN', source: 'LICENSE_LOT' })
  )
  choose('Submission deadline', 'Overdue')
  await waitFor(() =>
    expect(queries.at(-1)).toEqual({ page: '1', pageSize: '20', state: 'OPEN', source: 'LICENSE_LOT', overdue: 'true' })
  )
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  await waitFor(() =>
    expect(queries.at(-1)).toEqual({ page: '2', pageSize: '20', state: 'OPEN', source: 'LICENSE_LOT', overdue: 'true' })
  )
})

it('clears conflicting overdue filters and resets pagination when changing task state', async () => {
  mount('&view=tasks&page=3&taskState=OPEN&taskOverdue=true&taskSource=LICENSE_LOT')
  await screen.findByRole('button', { name: 'View task' })
  choose('Task status', 'Done')
  await waitFor(() =>
    expect(queries.at(-1)).toEqual({ page: '1', pageSize: '20', state: 'DONE', source: 'LICENSE_LOT' })
  )
  choose('Task status', 'All task statuses')
  await waitFor(() => expect(queries.at(-1)).toEqual({ page: '1', pageSize: '20', source: 'LICENSE_LOT' }))
})

it.each(['REQUEST', 'SUBSCRIPTION', 'LICENSE_LOT'] as const)(
  'direct %s task opens the existing invoice form with BE submitHint and returns to the task',
  async (source) => {
    task = taskFor(source)
    mount(`&view=tasks&invoiceTaskId=${taskId}&page=2`)
    await screen.findByText('Assigned IT')
    expect(queries).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Submit invoice for this task' }))
    await screen.findByRole('heading', { name: 'Submit invoice' })
    expect(screen.getByLabelText('Service month', { exact: true })).toHaveValue('2026-12')
    await waitFor(() =>
      expect(reads).toContain(
        source === 'REQUEST'
          ? 'request:request-1'
          : source === 'SUBSCRIPTION'
            ? 'subscription:subscription-1'
            : 'lot:lot-1'
      )
    )
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await screen.findByText('Assigned IT')
    expect(params().get('invoiceTaskId')).toBe(taskId)
  }
)

it.each(['INVOICED', 'ENDED'] as const)('DONE/%s tasks remain read-only', async (closedReason) => {
  task = { ...task, state: 'DONE', closedReason, closedAt: '2026-12-02T00:00:00Z' }
  mount(`&view=tasks&invoiceTaskId=${taskId}`)
  await screen.findByText(closedReason === 'INVOICED' ? 'Invoice submitted' : 'Obligation ended')
  expect(screen.queryByRole('button', { name: 'Submit invoice for this task' })).not.toBeInTheDocument()
})

it.each(['unassigned', 'other-it'] as const)('does not offer submission when an OPEN task is %s', async (scenario) => {
  task = { ...task, assignee: scenario === 'unassigned' ? null : { employeeId: 'it-other', fullName: 'Other IT' } }
  mount(`&view=tasks&invoiceTaskId=${taskId}`)
  await screen.findByText(scenario === 'unassigned' ? 'No current assignee' : 'Other IT')
  expect(screen.queryByRole('button', { name: 'Submit invoice for this task' })).not.toBeInTheDocument()
})

it('blocks submission when the returned hint points to a different subject', async () => {
  task = { ...task, submitHint: { link: { requestId: 'unrelated-request' }, servicePeriodMonth: '2026-12' } }
  mount(`&view=tasks&invoiceTaskId=${taskId}`)
  await screen.findByText('Assigned IT')
  expect(screen.queryByRole('button', { name: 'Submit invoice for this task' })).not.toBeInTheDocument()
})

it('reads an obligation again when returning to a reopened task instead of retaining its previous DONE state', async () => {
  task = { ...task, state: 'DONE', closedReason: 'INVOICED', closedAt: '2026-12-02T00:00:00Z' }
  mount(`&view=tasks&invoiceTaskId=${taskId}`)
  await screen.findByText('Invoice submitted')
  expect(screen.queryByRole('button', { name: 'Submit invoice for this task' })).not.toBeInTheDocument()
  task = { ...task, state: 'OPEN', closedReason: null, closedAt: null, overdue: true }
  fireEvent.click(screen.getByRole('button', { name: 'Back to invoice tasks' }))
  await screen.findByRole('button', { name: 'View task' })
  fireEvent.click(screen.getByRole('button', { name: 'View task' }))
  await screen.findByRole('button', { name: 'Submit invoice for this task' })
  expect(screen.queryByText('Invoice submitted')).not.toBeInTheDocument()
  expect(screen.getByText('Overdue')).toBeInTheDocument()
})

it('retries list load failures and handles an unavailable direct task without offering submission', async () => {
  let attempts = 0
  server.use(
    http.get('*/api/v1/invoice-tasks', () => {
      attempts += 1
      return attempts === 1
        ? HttpResponse.json({ error: { code: 'SERVICE_UNAVAILABLE' } }, { status: 503 })
        : HttpResponse.json({ data: { items: [task], pagination: taskPagination } })
    })
  )
  mount('&view=tasks')
  await screen.findByRole('alert')
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await screen.findByText('Task app · Team plan')
  expect(attempts).toBe(2)
  server.use(
    http.get('*/api/v1/invoice-tasks/:id', () =>
      HttpResponse.json({ error: { code: 'INVOICE_TASK.NOT_FOUND' } }, { status: 404 })
    )
  )
  fireEvent.click(screen.getByRole('button', { name: 'View task' }))
  await screen.findByRole('alert')
  expect(screen.queryByRole('button', { name: 'Submit invoice for this task' })).not.toBeInTheDocument()
})

it.each(['id', 'no-id'] as const)(
  'refreshes task caches after explicit submission, including uncertain success (%s)',
  async (responseKind) => {
    task = taskFor('LICENSE_LOT')
    const submitted: unknown[] = []
    const document = {
      id: 'document-1',
      fileName: 'invoice.pdf',
      status: 'PENDING_ATTACH',
      purpose: 'PURCHASE_DOCUMENT'
    }
    server.use(
      http.post('*/api/v1/documents', () =>
        HttpResponse.json({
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
      http.post('*/api/v1/documents/document-1/complete', () => HttpResponse.json({ data: { document } })),
      http.get('*/api/v1/documents/document-1', () => HttpResponse.json({ data: { document } })),
      http.post('*/api/v1/purchase-invoice-readings', () =>
        HttpResponse.json({ error: { code: 'AI.DISABLED' } }, { status: 403 })
      ),
      http.post('*/api/v1/purchase-invoices/preview', () =>
        HttpResponse.json({
          data: {
            label: 'NEW_PURCHASE',
            servicePeriodMonth: '2026-12',
            matchResult: 'MATCHED',
            flags: [],
            chargedCostCenter: null,
            commitment: null
          }
        })
      ),
      http.post('*/api/v1/purchase-invoices', async ({ request }) => {
        submitted.push(await request.json())
        task = { ...task, state: 'DONE', closedReason: 'INVOICED', closedAt: '2026-12-06T00:00:00Z' }
        return HttpResponse.json({ data: responseKind === 'id' ? { id: 'invoice-new' } : null }, { status: 201 })
      }),
      http.get('*/api/v1/purchase-invoices/invoice-new', () =>
        HttpResponse.json({
          data: {
            id: 'invoice-new',
            vendorInvoiceNumber: 'INV-TASK-1',
            state: 'SUBMITTED',
            label: 'NEW_PURCHASE',
            servicePeriodMonth: '2026-12',
            issuedOn: '2026-12-04',
            periodIndex: null,
            periodCount: null,
            quantity: 1,
            netAmount: { amount: '250000', currency: 'VND' },
            unitPriceOriginal: { amount: '250000', currency: 'VND' },
            deductibleTax: { amount: '0', currency: 'VND' },
            nonDeductibleTax: { amount: '0', currency: 'VND' },
            matchResult: 'MATCHED',
            flags: [],
            paymentSource: 'COMPANY_CARD',
            linkKind: 'LICENSE_LOT',
            licenseLotId: 'lot-1',
            requestId: null,
            subscriptionId: null,
            submittedBy: { employeeId: 'it-1' },
            documents: [],
            exchange: null,
            confirmation: null,
            returned: null,
            returnReason: null,
            resubmissionOfId: null,
            resubmittedAsId: null,
            poolExpected: null,
            poolVariance: null,
            chargedCostCenterId: null
          }
        })
      )
    )
    const client = mount(`&view=tasks&invoiceTaskId=${taskId}`)
    const listKey = getInvoiceTaskListQueryKey({ page: 1, pageSize: 20, state: 'OPEN' })
    client.setQueryData(listKey, { data: { items: [task], pagination: taskPagination } })
    client.setQueryData(getItAdminDashboardGetQueryKey(), { data: { sections: {} } })
    await screen.findByText('Assigned IT')
    fireEvent.click(screen.getByRole('button', { name: 'Submit invoice for this task' }))
    await screen.findByRole('heading', { name: 'Submit invoice' })
    for (const [label, value] of [
      ['Invoice number', 'INV-TASK-1'],
      ['Invoice date', '2026-12-04'],
      ['Quantity', '1'],
      ['Original unit price', '250000'],
      ['Amount before tax in Vietnamese dong', '250000']
    ])
      fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } })
    fireEvent.change(screen.getByLabelText('Invoice document', { exact: true }), {
      target: { files: [new File(['invoice'], 'invoice.pdf', { type: 'application/pdf' })] }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Upload document' }))
    await screen.findByText('invoice.pdf')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Preview invoice' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Preview invoice' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send invoice to Finance' })).toBeEnabled())
    expect(submitted).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Send invoice to Finance' }))
    if (responseKind === 'no-id') {
      await waitFor(() => expect(submitted).toHaveLength(1))
      await waitFor(() => expect(client.getQueryState(listKey)?.isInvalidated).toBe(true))
      expect(client.getQueryState(getInvoiceTaskGetQueryKey(taskId))?.isInvalidated).toBe(true)
      expect(client.getQueryState(getItAdminDashboardGetQueryKey())?.isInvalidated).toBe(true)
      expect(screen.getByRole('button', { name: 'Send invoice to Finance' })).toBeDisabled()
      expect(screen.getByLabelText('Invoice number', { exact: true })).toHaveValue('INV-TASK-1')
      expect(params().has('invoiceId')).toBe(false)
      return
    }
    await screen.findByRole('heading', { name: 'INV-TASK-1' })
    expect(submitted).toEqual([
      expect.objectContaining({
        link: { licenseLotId: 'lot-1' },
        servicePeriodMonth: '2026-12',
        documentIds: ['document-1']
      })
    ])
    expect(client.getQueryState(listKey)?.isInvalidated).toBe(true)
    const detailKey = getInvoiceTaskGetQueryKey(taskId)
    // The route transition may already remount and refresh this invalidated detail.
    expect(
      client.getQueryState(detailKey)?.isInvalidated ||
        client.getQueryData<{ data: { state: string } }>(detailKey)?.data.state === 'DONE'
    ).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Back to invoices' }))
    await screen.findByText('Invoice submitted')
    expect(screen.queryByRole('button', { name: 'Submit invoice for this task' })).not.toBeInTheDocument()
  }
)
