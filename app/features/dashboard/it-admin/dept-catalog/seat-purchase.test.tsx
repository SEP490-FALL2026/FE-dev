import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import type { SubscriptionResponseDtoData } from '~/shared/api/generated/model/subscriptions'
import { SeatPurchaseDialog } from './components/seat-purchase-dialog'

const subscription = {
  id: 'sub',
  status: 'ACTIVE',
  seatCounting: 'FIXED',
  startDate: '2026-12-01',
  lines: [
    { id: 'line', plan: { id: 'plan', name: 'Team' }, closedOn: null },
    { id: 'source', plan: { id: 'other', name: 'Basic' }, closedOn: null }
  ]
} as NonNullable<SubscriptionResponseDtoData>
const people = [1, 2].map((n) => ({
  requestId: 'group',
  type: 'GROUP_GRANT',
  beneficiary: { employeeId: `person-${n}`, fullName: `Person ${n}`, workEmail: `person${n}@example.test` },
  execution: { taskId: `task-${n}`, status: 'QUEUED' }
}))
const page = (items: unknown[]) => ({
  data: { items, pagination: { page: 1, pageSize: 100, totalItems: items.length, totalPages: 1 } }
})
let bodies: Record<string, unknown>[] = []
let failure = ''
const server = setupServer(
  http.get('*/api/v1/me', () => HttpResponse.json({ data: { employee: { id: 'it' }, roles: ['IT_ADMIN'] } })),
  http.get('*/api/v1/grant-queue', () => HttpResponse.json(page(people))),
  http.get('*/api/v1/provisioning-tasks/:id', () =>
    HttpResponse.json({
      data: { task: { kind: 'GRANT', status: 'QUEUED', awaitingItAdmin: false, actingItAdmins: [{ id: 'it' }] } }
    })
  ),
  http.get('*/api/v1/departments', () => HttpResponse.json(page([]))),
  http.post('*/api/v1/subscription-lines/line/purchases', async ({ request }) => {
    bodies.push((await request.json()) as Record<string, unknown>)
    await delay(30)
    return failure
      ? HttpResponse.json(
          { error: { code: failure } },
          { status: failure === 'SEAT_PURCHASE.NOT_IN_CHARGE' ? 403 : 409 }
        )
      : HttpResponse.json(
          {
            data: {
              id: 'purchase-id',
              code: 'MUA-000007',
              quantity: 2,
              purchasedOn: '2026-12-01',
              invoiceObligation: 'WORKING_DAYS',
              invoiceDueOn: '2026-12-07',
              changes: []
            }
          },
          { status: 201 }
        )
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  bodies = []
  failure = ''
  await setAppLanguage('en', false)
})
async function open() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <SeatPurchaseDialog subscription={subscription} lineId='line' onClose={() => {}} />
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByLabelText(/Person 1/))
  fireEvent.click(screen.getByLabelText(/Person 2/))
  fireEvent.change(screen.getByLabelText('Purchase date'), { target: { value: '2026-12-01' } })
}
it('purchases for the selected group beneficiaries once and retains the returned invoice identity', async () => {
  await open()
  const submit = screen.getByRole('button', { name: 'Save' })
  fireEvent.click(submit)
  fireEvent.click(submit)
  expect(await screen.findByText('Recorded purchase MUA-000007')).toBeInTheDocument()
  expect(bodies).toEqual([
    {
      purchasedOn: '2026-12-01',
      items: [
        { requestId: 'group', beneficiaryEmployeeId: 'person-1', taskId: 'task-1' },
        { requestId: 'group', beneficiaryEmployeeId: 'person-2', taskId: 'task-2' }
      ]
    }
  ])
  expect(document.querySelector('[data-seat-purchase-id="purchase-id"]')).toBeInTheDocument()
})
it.each(['SEAT_PURCHASE.NOT_IN_CHARGE', 'SEAT_PURCHASE.STOCK_AVAILABLE', 'SEAT_LEDGER.BELOW_OCCUPANCY'])(
  'preserves all selected people after an atomic %s failure and never retries the write',
  async (code) => {
    failure = code
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled())
    expect(screen.getByLabelText(/Person 1/)).toBeChecked()
    expect(screen.getByLabelText(/Person 2/)).toBeChecked()
    expect(screen.getByLabelText('Purchase date')).toHaveValue('2026-12-01')
    expect(bodies).toHaveLength(1)
  }
)
