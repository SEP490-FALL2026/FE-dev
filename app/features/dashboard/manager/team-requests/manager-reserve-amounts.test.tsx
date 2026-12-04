import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { managerReadHandlers } from '../../../../../test/fixtures/manager-integration'
import { ManagerLiveRequest } from './views/manager-live-request'
import { ManagerTicketDetail } from './views/manager-ticket-detail'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { RequestReserveAmounts } from '~/entities/request/components/request-reserve-amounts'
import { managerRequest, queueItem } from '../../../../../test/fixtures/manager-api'
import { ManagerRequestSpend } from './components/manager-request-spend'
import { ManagerSpendQueueStatus } from './components/manager-spend-queue-status'

const amounts = {
  reserveDraw: { amount: '9007199254740993.25', currency: 'VND' },
  reserveDrawCap: { amount: '10000000', currency: 'VND' }
}
const blocked = {
  ...queueItem,
  ...amounts,
  budgetOutcome: 'BLOCKED',
  stage: 'BLOCKED',
  readyToSubmit: false,
  blockedReasons: ['RESERVE_DRAW_OVER_CAP']
} satisfies typeof queueItem

const server = setupServer(...managerReadHandlers)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())

const blockedRequest = {
  ...managerRequest,
  state: 'AWAITING_SPEND_SUBMISSION',
  spend: { ...blocked, refusalReason: null }
} satisfies typeof managerRequest

function mount(node: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>
  )
}

beforeEach(() => setAppLanguage('en', false))

it.each([
  ['en', 'Reserve draw', 'Reserve draw cap', '9,007,199,254,740,993.25'],
  ['vi', 'Phần lấy từ dự phòng', 'Trần lấy từ dự phòng', '9.007.199.254.740.993,25']
] as const)('renders the exact server reserve amounts in %s', async (language, draw, cap, value) => {
  await setAppLanguage(language, false)
  render(<RequestReserveAmounts amounts={amounts} />)
  expect(screen.getByText(draw)).toBeVisible()
  expect(screen.getByText(cap)).toBeVisible()
  expect(screen.getByText(new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))).toBeVisible()
  expect(screen.queryByText(/50,000,000|50\.000\.000/)).not.toBeInTheDocument()
})

it.each(['reserveDraw', 'reserveDrawCap'] as const)('hides withheld reserve figures when %s is null', (field) => {
  render(<RequestReserveAmounts amounts={{ ...amounts, [field]: null }} />)
  expect(screen.queryByText('Reserve draw')).not.toBeInTheDocument()
  expect(screen.queryByText('Reserve draw cap')).not.toBeInTheDocument()
})

it('keeps a real zero cap visible without deriving another budget amount', () => {
  render(<RequestReserveAmounts amounts={{ ...amounts, reserveDrawCap: { amount: '0', currency: 'VND' } }} />)
  expect(screen.getByText('Reserve draw cap')).toBeVisible()
  expect(screen.getByText('0 VND')).toBeVisible()
})

it('shows the first-check reserve cap reason and figures on a Request', () => {
  render(
    <ManagerRequestSpend
      request={{
        ...managerRequest,
        spend: { ...blocked, refusalReason: null }
      }}
    />
  )
  expect(screen.getByText('The reserve draw exceeds 20% of the department reserve')).toBeVisible()
  expect(screen.getByText('Reserve draw cap')).toBeVisible()
  expect(screen.getByText(/9,007,199,254,740,993.25/)).toBeVisible()
})

it('keeps a mixed ticket item cap and blocking reason associated with its software', () => {
  render(
    <ManagerSpendQueueStatus
      items={[
        { ...queueItem, plan: { ...queueItem.plan!, applicationName: 'Allowed software' } },
        { ...blocked, requestId: 'blocked-item', plan: { ...queueItem.plan!, applicationName: 'Blocked software' } }
      ]}
      onReserve={vi.fn()}
    />
  )
  const item = screen.getByText('Blocked software').parentElement!
  expect(within(item).getByText('The reserve draw exceeds 20% of the department reserve')).toBeVisible()
  expect(within(item).getByText('Reserve draw cap')).toBeVisible()
  expect(
    within(screen.getByText('Allowed software').parentElement!).queryByText('Reserve draw cap')
  ).not.toBeInTheDocument()
})

it('opens reserve confirmation for the correct item using the server figures', () => {
  const reserve = vi.fn()
  const item = { ...queueItem, ...amounts, stage: 'RESERVE_CONFIRMATION' } satisfies typeof queueItem
  render(<ManagerSpendQueueStatus items={[item]} onReserve={reserve} />)
  fireEvent.click(screen.getByRole('button', { name: 'Confirm reserve use' }))
  expect(reserve).toHaveBeenCalledExactlyOnceWith(item)
})

it('mounts reserve information on the actual Request detail screen', async () => {
  server.use(
    http.get('*/api/v1/access-requests/:id', () =>
      HttpResponse.json({ success: true, data: { request: blockedRequest } })
    )
  )
  mount(<ManagerLiveRequest id={blockedRequest.id} employeeId='manager' onBack={vi.fn()} />)
  expect(await screen.findByText('Reserve draw cap')).toBeVisible()
  expect(screen.getByText('The reserve draw exceeds 20% of the department reserve')).toBeVisible()
})

it('mounts reserve information on each affected item of a ticket', async () => {
  const ticketId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  server.use(
    http.get('*/api/v1/request-tickets/:id', () =>
      HttpResponse.json({
        success: true,
        data: {
          ticket: {
            id: ticketId,
            status: 'IN_PROGRESS',
            requester: blockedRequest.requester,
            department: blockedRequest.department,
            submittedAt: blockedRequest.submittedAt,
            items: [
              {
                requestId: blockedRequest.id,
                position: 1,
                state: blockedRequest.state,
                latestReply: null,
                plan: { id: blockedRequest.plan!.planId, name: 'Standard' }
              }
            ]
          }
        }
      })
    ),
    http.get('*/api/v1/access-requests/:id', () =>
      HttpResponse.json({
        success: true,
        data: { request: { ...blockedRequest, ticketRef: { id: ticketId, position: 1, itemCount: 1 } } }
      })
    )
  )
  mount(<ManagerTicketDetail id={ticketId} employeeId='manager' canDecide={false} onBack={vi.fn()} />)
  expect(await screen.findByText('Reserve draw cap')).toBeVisible()
  expect(screen.getByText('The reserve draw exceeds 20% of the department reserve')).toBeVisible()
})
