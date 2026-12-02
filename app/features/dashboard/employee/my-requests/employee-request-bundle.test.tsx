import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'
import type { TicketResponseDtoDataTicket } from '~/shared/api/generated/model/request-tickets'
import type { AccessRequestResponseDtoDataRequest } from '~/shared/api/generated/model/access-requests'
import { accessRequest, employeeId, requestId, planId, pageResponse } from '../../../../../test/fixtures/employee-api'
import { EmployeeLiveRequestDetail } from './views/employee-live-request-detail'
import { EmployeeLiveRequestsView } from './views/employee-live-requests-view'

const ticketId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const siblingId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const ticket: TicketResponseDtoDataTicket = {
  id: ticketId,
  requester: accessRequest.requester,
  department: accessRequest.department,
  submittedAt: accessRequest.submittedAt,
  status: 'IN_PROGRESS',
  items: [requestId, siblingId].map((id, index) => ({
    position: index + 1,
    requestId: id,
    plan: { id: planId, name: index ? 'Notion Plus' : 'Canva Teams' },
    state: 'PENDING',
    termMonths: 3,
    routingMode: 'VIA_HEAD',
    latestReply: null
  }))
}
const requests: AccessRequestResponseDtoDataRequest[] = ticket.items.map((item, index) => ({
  ...accessRequest,
  id: item.requestId,
  ticketRef: { id: ticketId, position: item.position, itemCount: 2 },
  plan: { ...accessRequest.plan!, applicationName: index ? 'Notion' : 'Canva', planName: item.plan.name },
  businessReason: index ? 'Project documentation' : 'Design work',
  pricing: { ...accessRequest.pricing, amount: { amount: index ? '0.85' : '9007199254740993.25', currency: 'USD' } }
}))
const server = setupServer(
  http.get('*/api/v1/access-requests/drafts', () => HttpResponse.json(pageResponse([]))),
  http.get('*/api/v1/request-tickets/:id', () => HttpResponse.json({ success: true, data: { ticket } })),
  http.get('*/api/v1/access-requests/:id', ({ params }) =>
    HttpResponse.json({ success: true, data: { request: requests.find((item) => item.id === params.id) } })
  ),
  http.get('*/api/v1/access-requests/:id/timings', () => HttpResponse.json({ success: true, data: null })),
  http.get('*/api/v1/me/access-requests', () =>
    HttpResponse.json(
      pageResponse([
        {
          ...requests[0],
          involvement: 'SENT',
          myLine: null,
          softwareName: null,
          updatedAt: accessRequest.submittedAt,
          canWithdraw: true,
          outcome: null
        }
      ])
    )
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
})
function mount(ticketOnly = false) {
  const back = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <EmployeeLiveRequestDetail
          id={ticketOnly ? '' : requestId}
          ticketId={ticketOnly ? ticketId : undefined}
          employeeId={employeeId}
          onBack={back}
        />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return back
}
const totalText = formatDecimalMoney({ amount: '9007199254740994.1', currency: 'USD' }, 'en')!

it('opens every software item from an ordinary request detail and displays one exact total', async () => {
  const back = mount()
  await screen.findByText(totalText)
  expect(screen.getAllByRole('heading', { name: 'Canva' })).toHaveLength(1)
  expect(screen.getAllByRole('heading', { name: 'Notion' })).toHaveLength(1)
  expect(screen.getByText('Design work')).toBeInTheDocument()
  expect(screen.getByText('Project documentation')).toBeInTheDocument()
  expect(screen.getAllByText('Total estimated cost')).toHaveLength(1)
  expect(screen.getAllByText('Estimated cost')).toHaveLength(2)
  expect(screen.getByText(formatDecimalMoney(requests[0].pricing.amount!, 'en')!)).toBeInTheDocument()
  expect(screen.getByText(formatDecimalMoney(requests[1].pricing.amount!, 'en')!)).toBeInTheDocument()
  expect(screen.getAllByRole('heading', { name: 'Processing timeline' })).toHaveLength(1)
  expect(screen.getAllByRole('heading', { name: 'Business reason' })).toHaveLength(1)
  expect(screen.queryByRole('button', { name: /View ticket/ })).not.toBeInTheDocument()
  const first = screen
    .getAllByRole('heading', { name: 'Canva' })
    .find((heading) => heading.closest('article'))!
    .closest('article')!
  await within(first).findByRole('button', { name: 'Withdraw request' })
  expect(screen.queryByRole('button', { name: 'Progress and actions' })).not.toBeInTheDocument()
  expect(screen.getAllByText('Total estimated cost')).toHaveLength(1)
  expect(screen.getAllByText('Estimated cost')).toHaveLength(2)
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(back).toHaveBeenCalledOnce()
})
it('uses the same consolidated detail for the ticket URL after creation', async () => {
  mount(true)
  await screen.findByText(totalText)
  expect(screen.getByRole('heading', { name: 'Requested software (2)' })).toBeInTheDocument()
})
it('shows a shared reason once and keeps withdrawal available', async () => {
  server.use(
    http.get('*/api/v1/access-requests/:id', ({ params }) => {
      const request = requests.find((item) => item.id === params.id)
      return HttpResponse.json({
        success: true,
        data: { request: request && { ...request, businessReason: 'Same project' } }
      })
    }),
    http.get('*/api/v1/access-requests/:id/events', () => HttpResponse.json(pageResponse([])))
  )
  mount(true)
  await screen.findByText(totalText)
  expect(screen.getAllByText('Same project')).toHaveLength(1)
  const first = screen
    .getAllByRole('heading', { name: 'Canva' })
    .find((heading) => heading.closest('article'))!
    .closest('article')!
  expect(within(first).getByRole('button', { name: 'Withdraw request' })).toBeInTheDocument()
  expect(screen.getAllByRole('heading', { name: 'Business reason' })).toHaveLength(1)
  expect(screen.getAllByText('Same project')).toHaveLength(1)
})
it('shows the rejection reason under the business reason and labels the affected software', async () => {
  server.use(
    http.get('*/api/v1/access-requests/:id', ({ params }) => {
      const request = requests.find((item) => item.id === params.id)
      return HttpResponse.json({
        success: true,
        data: {
          request:
            request &&
            (params.id === requestId
              ? {
                  ...request,
                  state: 'REJECTED',
                  needDecision: {
                    decision: 'REJECTED',
                    reason: 'Not needed',
                    decidedBy: null,
                    deciderRole: 'MANAGER',
                    decidedAt: '2026-11-30T09:00:00Z'
                  }
                }
              : request)
        }
      })
    })
  )
  mount(true)
  await screen.findByText(totalText)
  const rejection = screen.getByRole('heading', { name: 'Rejection reason' }).closest('section')!
  expect(within(rejection).getByText('Canva')).toBeInTheDocument()
  expect(within(rejection).getByText('Not needed')).toBeInTheDocument()
  expect(screen.getAllByRole('heading', { name: 'Processing timeline' })).toHaveLength(1)
})
it('shows a shared rejection reason once when every item has the same reason', async () => {
  server.use(
    http.get('*/api/v1/access-requests/:id', ({ params }) => {
      const request = requests.find((item) => item.id === params.id)
      return HttpResponse.json({
        success: true,
        data: {
          request: request && {
            ...request,
            state: 'REJECTED',
            needDecision: {
              decision: 'REJECTED',
              reason: 'Not needed',
              decidedBy: null,
              deciderRole: 'MANAGER',
              decidedAt: '2026-11-30T09:00:00Z'
            }
          }
        }
      })
    })
  )
  mount(true)
  await screen.findByText(totalText)
  const rejection = screen.getByRole('heading', { name: 'Rejection reason' }).closest('section')!
  expect(within(rejection).getAllByText('Not needed')).toHaveLength(1)
  expect(within(rejection).queryByText('Canva')).not.toBeInTheDocument()
  expect(within(rejection).queryByText('Notion')).not.toBeInTheDocument()
})
it('keeps a single software request on the existing detail screen', async () => {
  server.use(
    http.get('*/api/v1/access-requests/:id', () =>
      HttpResponse.json({ success: true, data: { request: accessRequest } })
    )
  )
  mount()
  await screen.findByText('Estimated cost')
  expect(screen.getByRole('heading', { name: 'Test Software' })).toBeInTheDocument()
  expect(screen.queryByText('Total estimated cost')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /View ticket/ })).not.toBeInTheDocument()
})
it('does not show a partial total when a sibling fails, then recovers on retry', async () => {
  let fail = true
  server.use(
    http.get('*/api/v1/access-requests/:id', ({ params }) =>
      params.id === siblingId && fail
        ? HttpResponse.json({ error: { code: 'TEMPORARY' } }, { status: 503 })
        : HttpResponse.json({ success: true, data: { request: requests.find((item) => item.id === params.id) } })
    )
  )
  mount()
  await screen.findByText('Some items could not be loaded. Reload to calculate the complete total.')
  expect(screen.getByText('Total unavailable')).toBeInTheDocument()
  expect(screen.queryByText(totalText)).not.toBeInTheDocument()
  fail = false
  fireEvent.click(screen.getAllByRole('button', { name: 'Try again' })[0])
  await screen.findByText(totalText)
})
it('does not combine different currencies', async () => {
  server.use(
    http.get('*/api/v1/access-requests/:id', ({ params }) => {
      const request = requests.find((item) => item.id === params.id)!
      return HttpResponse.json({
        success: true,
        data: {
          request:
            params.id === siblingId
              ? { ...request, pricing: { ...request.pricing, amount: { amount: '100', currency: 'VND' } } }
              : request
        }
      })
    })
  )
  mount()
  await screen.findByText('The items use different currencies, so a combined total is unavailable.')
  expect(screen.getByText('Total unavailable')).toBeInTheDocument()
})
it('does not treat an unpriced item as zero', async () => {
  server.use(
    http.get('*/api/v1/access-requests/:id', ({ params }) => {
      const request = requests.find((item) => item.id === params.id)!
      return HttpResponse.json({
        success: true,
        data: {
          request:
            params.id === siblingId
              ? { ...request, pricing: { ...request.pricing, status: 'MISSING', amount: null } }
              : request
        }
      })
    })
  )
  mount()
  await screen.findByText(
    'Some items do not have an estimate yet. The total will be available when all items are priced.'
  )
  expect(screen.getByText('Total unavailable')).toBeInTheDocument()
  expect(screen.queryByText(totalText)).not.toBeInTheDocument()
})
it.each([false, true])(
  'does not present a visible subset as the total for the entire request (ticket URL: %s)',
  async (ticketOnly) => {
    server.use(
      http.get('*/api/v1/request-tickets/:id', () =>
        HttpResponse.json({ success: true, data: { ticket: { ...ticket, items: [ticket.items[0]] } } })
      )
    )
    mount(ticketOnly)
    await screen.findByText('Some items could not be loaded. Reload to calculate the complete total.')
    expect(screen.getByText('Total unavailable')).toBeInTheDocument()
  }
)
it('does not add a separate ticket link to the request list', async () => {
  const navigate = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <EmployeeLiveRequestsView onSelectTab={navigate} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await screen.findByText('Canva')
  expect(screen.queryByRole('button', { name: /View ticket/ })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'View details' }))
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('request-detail', { id: requestId }))
})
it('shows one connected timeline when all software share the same stages', async () => {
  server.use(
    http.get('*/api/v1/access-requests/:id/timings', ({ params }) =>
      HttpResponse.json({
        success: true,
        data: {
          timings: {
            requestId: params.id,
            submittedAt: ticket.submittedAt,
            segments: {
              NEED: { startedAt: ticket.submittedAt, endedAt: null },
              IT_ASSESSMENT: null,
              QUEUE_WAIT: null,
              SPEND_DECISION: null,
              GRANT: null
            }
          }
        }
      })
    )
  )
  mount(true)
  await screen.findByText('Need approval')
  const timeline = screen.getByRole('list', { name: 'Processing progress' })
  expect(within(timeline).getAllByRole('listitem')).toHaveLength(2)
  expect(screen.queryByText(/software items are at different stages/i)).not.toBeInTheDocument()
})

it('keeps one honest summary when software processing diverges', async () => {
  server.use(
    http.get('*/api/v1/access-requests/:id/timings', ({ params }) =>
      HttpResponse.json({
        success: true,
        data: {
          timings: {
            requestId: params.id,
            submittedAt: ticket.submittedAt,
            segments: {
              NEED: { startedAt: ticket.submittedAt, endedAt: params.id === siblingId ? ticket.submittedAt : null },
              IT_ASSESSMENT: null,
              QUEUE_WAIT: null,
              SPEND_DECISION: null,
              GRANT: null
            }
          }
        }
      })
    )
  )
  mount(true)
  expect(await screen.findByText(/software items are at different stages/i)).toBeInTheDocument()
  expect(screen.getAllByRole('list', { name: 'Processing timeline' })).toHaveLength(1)
})


