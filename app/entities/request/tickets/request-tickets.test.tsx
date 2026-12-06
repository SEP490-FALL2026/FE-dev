import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import type { TicketResponseDtoDataTicket } from '~/shared/api/generated/model/request-tickets'
import {
  employeeId,
  employeeProfile,
  pageResponse,
  planId,
  requestId,
  accessRequest
} from '../../../../test/fixtures/employee-api'
import { catalogApplication, catalogPlan } from '../../../../test/fixtures/employee-catalog'
import { managerId, managerProfile } from '../../../../test/fixtures/manager-api'
import { needItem } from '../../../../test/fixtures/manager-integration'
import { answerChecklist, checklistBody, policyStepHandlers } from '../../../../test/fixtures/policy'
import { TicketForm } from './ticket-form'
import { TicketView } from './ticket-view'
import { TicketDecision } from './ticket-decision'
import { RequestRevision } from '../components/request-revision'
import { collectTicketRows, groupTicketRows } from './group-ticket-rows'

const ticketId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const otherRequest = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const ticket: TicketResponseDtoDataTicket = {
  id: ticketId,
  requester: { employeeId, employeeCode: 'NV-01', fullName: 'Alex Requester' },
  department: { id: employeeId, code: 'ENG', name: 'Engineering' },
  submittedAt: '2026-11-29T09:00:00Z',
  status: 'IN_PROGRESS',
  items: [
    {
      position: 1,
      requestId,
      plan: { id: planId, name: 'Design Pro' },
      state: 'PENDING',
      termMonths: 3,
      routingMode: 'VIA_HEAD',
      latestReply: null
    },
    {
      position: 2,
      requestId: otherRequest,
      plan: { id: employeeId, name: 'Editor Pro' },
      state: 'PENDING',
      termMonths: 6,
      routingMode: 'VIA_HEAD',
      latestReply: null
    }
  ]
}
const sent = vi.fn()
const server = setupServer(
  ...policyStepHandlers,
  http.get('*/api/v1/me', () => HttpResponse.json({ success: true, data: employeeProfile })),
  http.get('*/api/v1/requestable-applications', () => HttpResponse.json(pageResponse([catalogApplication]))),
  http.get('*/api/v1/requestable-plans', () =>
    HttpResponse.json(pageResponse([{ ...catalogPlan, costsMoney: true, canSubmit: true }]))
  ),
  http.get('*/api/v1/request-tickets/:id', () => HttpResponse.json({ success: true, data: { ticket } })),
  http.get('*/api/v1/need-decisions', () =>
    HttpResponse.json(
      pageResponse(
        ticket.items.map((item) => ({
          ...needItem,
          requestId: item.requestId,
          ticketRef: { id: ticketId, position: item.position, itemCount: 2 }
        }))
      )
    )
  ),
  http.post('*/api/v1/request-tickets', async ({ request }) => {
    sent(await request.json())
    return HttpResponse.json({ success: true, data: { ticket } }, { status: 201 })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  sent.mockReset()
  await setAppLanguage('en', false)
})
function mount(node: React.ReactNode) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>
  )
}
async function choosePlan() {
  fireEvent.focus(screen.getByRole('combobox', { name: 'Software' }))
  fireEvent.click(await screen.findByRole('option', { name: /Test Software/ }))
  fireEvent.focus(screen.getByRole('combobox', { name: 'Software plan' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Standard' }))
  fireEvent.change(screen.getByLabelText(/^Term of use/), { target: { value: '3' } })
}

it('groups visible items in ticket position while preserving the first group in queue order', () => {
  const ref = (position: number) => ({ id: ticketId, position, itemCount: 2 })
  const rows = [
    { id: 'a', ticketRef: ref(2) },
    { id: 'single', ticketRef: null },
    { id: 'b', ticketRef: ref(1) }
  ]
  expect(groupTicketRows(rows).map((row) => row.id)).toEqual(['b', 'a', 'single'])
  expect(rows.map((row) => row.id)).toEqual(['a', 'single', 'b'])
})

it('groups ticket rows while retaining separate batches and standalone requests', () => {
  const ref = (position: number) => ({ id: ticketId, position, itemCount: 3 })
  const rows = [
    { id: 'b', batch: 'one', ticketRef: ref(2) },
    { id: 'single', batch: 'one', ticketRef: null },
    { id: 'a', batch: 'one', ticketRef: ref(1) },
    { id: 'c', batch: 'two', ticketRef: ref(3) }
  ]
  expect(collectTicketRows(rows, (row) => row.batch).map((group) => group.map((row) => row.id))).toEqual([
    ['a', 'b'],
    ['single'],
    ['c']
  ])
  expect(rows.map((row) => row.id)).toEqual(['b', 'single', 'a', 'c'])
})

it('submits a trimmed item through the generated ticket route and prevents a double send', async () => {
  const created = vi.fn()
  mount(<TicketForm onCreated={created} />)
  await choosePlan()
  fireEvent.change(screen.getByLabelText('Reason for this item'), { target: { value: '  Design launch assets  ' } })
  const submit = screen.getByRole('button', { name: 'Send ticket' })
  fireEvent.click(submit)
  fireEvent.click(submit)
  await waitFor(() => expect(sent).toHaveBeenCalledOnce())
  expect(sent).toHaveBeenCalledWith({ items: [{ planId, businessReason: 'Design launch assets', termMonths: 3 }] })
  await waitFor(() => expect(created).toHaveBeenCalledWith(ticketId))
})

it('keeps the selected replacement access on a ticket item submitted to the backend', async () => {
  server.use(
    http.post('*/api/v1/access-requests/preview', () =>
      HttpResponse.json({
        data: {
          preview: {
            canSubmit: false,
            otherPlansHeld: [
              {
                assignmentId: 'held-standard',
                planId: 'other-plan',
                planName: 'Current Standard',
                provisioningType: 'K2',
                monthlyPrice: null,
                paidThroughOn: null,
                revocationUnderWay: false
              }
            ]
          }
        }
      })
    )
  )
  mount(<TicketForm onCreated={() => {}} />)
  await choosePlan()
  fireEvent.change(screen.getByLabelText('Reason for this item'), { target: { value: 'Upgrade for design' } })
  fireEvent.click(screen.getByRole('button', { name: 'Check this item' }))
  fireEvent.click(await screen.findByRole('radio', { name: /Current Standard/ }))
  fireEvent.click(screen.getByRole('checkbox', { name: /replaces Current Standard/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Send ticket' }))
  await waitFor(() =>
    expect(sent).toHaveBeenCalledWith({
      items: [{ planId, businessReason: 'Upgrade for design', termMonths: 3, switchFromAssignmentId: 'held-standard' }]
    })
  )
})

it('allows at most six items and supports copying a reason without submitting', async () => {
  mount(<TicketForm onCreated={vi.fn()} />)
  const apply = screen.getByRole('button', { name: 'Use this reason for every item' })
  expect(apply).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Shared reason (optional)'), { target: { value: 'Team project' } })
  const add = screen.getByRole('button', { name: 'Add a plan' })
  fireEvent.click(apply)
  for (let index = 0; index < 5; index++) fireEvent.click(add)
  expect(add).toBeDisabled()
  expect(screen.getAllByLabelText('Reason for this item')).toHaveLength(6)
  expect(screen.getAllByRole('button', { name: 'Use this reason for every item' })).toHaveLength(1)
  for (const reason of screen.getAllByLabelText('Reason for this item')) expect(reason).toHaveValue('Team project')
  fireEvent.change(screen.getAllByLabelText('Reason for this item')[1], { target: { value: 'Individual reason' } })
  expect(screen.getAllByLabelText('Reason for this item')[0]).toHaveValue('Team project')
  expect(screen.getAllByLabelText('Reason for this item')[1]).toHaveValue('Individual reason')
  fireEvent.change(screen.getByLabelText('Shared reason (optional)'), { target: { value: 'Updated project' } })
  fireEvent.click(apply)
  for (const reason of screen.getAllByLabelText('Reason for this item')) expect(reason).toHaveValue('Updated project')
  expect(sent).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Remove item 2' }))
  expect(add).toBeEnabled()
})

it('loads paid plans only after choosing software and clears the old plan and term when switching software', async () => {
  const requestedApplications: Array<string | null> = []
  server.use(
    http.get('*/api/v1/requestable-applications', () =>
      HttpResponse.json(
        pageResponse([
          catalogApplication,
          { ...catalogApplication, id: employeeId, name: 'Other software' },
          { ...catalogApplication, id: requestId, name: 'Free software', costsMoney: false }
        ])
      )
    ),
    http.get('*/api/v1/requestable-plans', ({ request }) => {
      const applicationId = new URL(request.url).searchParams.get('applicationId')
      requestedApplications.push(applicationId)
      return HttpResponse.json(
        pageResponse(
          applicationId === planId
            ? [catalogPlan]
            : [
                {
                  ...catalogPlan,
                  id: employeeId,
                  name: 'Other plan',
                  application: { ...catalogPlan.application, id: employeeId }
                },
                { ...catalogPlan, id: requestId, name: 'Free plan', costsMoney: false }
              ]
        )
      )
    })
  )
  mount(<TicketForm onCreated={vi.fn()} />)
  expect(screen.getByRole('combobox', { name: 'Software plan' })).toBeDisabled()
  expect(requestedApplications).toEqual([])
  await choosePlan()
  fireEvent.change(screen.getByLabelText('Reason for this item'), { target: { value: 'Keep my work reason' } })
  expect(screen.getByRole('button', { name: 'Send ticket' })).toBeEnabled()
  fireEvent.focus(screen.getByRole('combobox', { name: 'Software' }))
  expect(screen.queryByRole('option', { name: 'Free software' })).not.toBeInTheDocument()
  fireEvent.click(await screen.findByRole('option', { name: 'Other software' }))
  expect(screen.getByRole('combobox', { name: 'Software plan' })).toHaveValue('')
  expect(screen.queryByLabelText(/^Term of use/)).not.toBeInTheDocument()
  expect(screen.getByLabelText('Reason for this item')).toHaveValue('Keep my work reason')
  expect(screen.getByRole('button', { name: 'Send ticket' })).toBeDisabled()
  fireEvent.focus(screen.getByRole('combobox', { name: 'Software plan' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Other plan' }))
  expect(screen.getByLabelText(/^Term of use/)).not.toHaveValue('3')
  expect(requestedApplications).toEqual([planId, employeeId])
  fireEvent.focus(screen.getByRole('combobox', { name: 'Software plan' }))
  expect(screen.queryByRole('option', { name: 'Free plan' })).not.toBeInTheDocument()
})

it('keeps all fields and marks the refused item by its one-based position', async () => {
  server.use(
    http.post('*/api/v1/request-tickets', () =>
      HttpResponse.json(
        {
          success: false,
          error: {
            code: 'REQUEST_TICKET.ITEMS_REFUSED',
            details: { items: [{ position: 1, planId, reason: 'HAS_OPEN_REQUEST' }] }
          }
        },
        { status: 422 }
      )
    )
  )
  const created = vi.fn()
  mount(<TicketForm onCreated={created} />)
  await choosePlan()
  fireEvent.change(screen.getByLabelText('Reason for this item'), { target: { value: 'Keep this reason' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send ticket' }))
  await screen.findByText('You already have an open request for this plan')
  expect(screen.getByDisplayValue('Keep this reason')).toBeInTheDocument()
  expect(created).not.toHaveBeenCalled()
})

it('does not allow another create after an ambiguous response', async () => {
  server.use(http.post('*/api/v1/request-tickets', () => HttpResponse.error()))
  mount(<TicketForm onCreated={vi.fn()} />)
  await choosePlan()
  fireEvent.change(screen.getByLabelText('Reason for this item'), { target: { value: 'Project design' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send ticket' }))
  await screen.findByText('The result could not be confirmed. Reload the ticket or request list before sending again.')
  expect(screen.getByRole('button', { name: 'Send ticket' })).toBeDisabled()
})

it('sends a reply on ordinary Request resubmission', async () => {
  server.use(
    http.post('*/api/v1/access-requests/:id/resubmission', async ({ request }) => {
      sent(await request.json())
      return HttpResponse.json({ success: true, data: { request: accessRequest } })
    })
  )
  mount(<RequestRevision id={requestId} departmentId={employeeId} group={false} />)
  fireEvent.change(screen.getByLabelText('Reply to the reviewer'), {
    target: { value: '  Scope clarified as requested  ' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Resubmit request' }))
  await waitFor(() => expect(sent).toHaveBeenCalledWith({ replyNote: 'Scope clarified as requested' }))
})

it('shows a Finance ticket as read only and renders the reply on its own item', async () => {
  server.use(
    http.get('*/api/v1/me', () =>
      HttpResponse.json({
        success: true,
        data: { ...employeeProfile, employee: { ...employeeProfile.employee, id: managerId }, roles: ['FINANCE'] }
      })
    ),
    http.get('*/api/v1/request-tickets/:id', () =>
      HttpResponse.json({
        success: true,
        data: {
          ticket: {
            ...ticket,
            items: [
              {
                ...ticket.items[0],
                latestReply: {
                  kind: 'REQUESTER_RESUBMISSION',
                  note: 'Clarified the project',
                  author: { id: employeeId, name: 'Alex' },
                  createdAt: '2026-11-29T10:00:00Z'
                }
              },
              ticket.items[1]
            ]
          }
        }
      })
    )
  )
  mount(<TicketView id={ticketId} onOpenRequest={vi.fn()} />)
  await screen.findByText('Clarified the project')
  expect(screen.getByText('Design Pro')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Withdraw eligible items' })).not.toBeInTheDocument()
  expect(screen.queryByText('Decision for selected items')).not.toBeInTheDocument()
})

it('decides only selected items with one policy checklist and reports partial results', async () => {
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json({ success: true, data: managerProfile })),
    http.post('*/api/v1/request-tickets/:id/need-decisions', async ({ request }) => {
      sent(await request.json())
      if (sent.mock.calls.length === 2)
        return HttpResponse.json({
          success: true,
          data: { results: [{ requestId: otherRequest, outcome: 'APPROVED', reason: null }] }
        })
      return HttpResponse.json({
        success: true,
        data: {
          results: [
            { requestId, outcome: 'APPROVED', reason: null },
            { requestId: otherRequest, outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' }
          ]
        }
      })
    })
  )
  mount(<TicketDecision ticket={ticket} kind='need' blocked={false} />)
  await screen.findByRole('checkbox', { name: 'Select item 1' })
  await answerChecklist()
  fireEvent.click(screen.getByRole('radio', { name: 'Approve' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }))
  await waitFor(() =>
    expect(sent).toHaveBeenCalledWith({
      requestIds: [requestId, otherRequest],
      decision: 'APPROVE',
      checklist: checklistBody('1.2')
    })
  )
  await screen.findByText('Temporary error; retry this item')
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await waitFor(() => expect(sent).toHaveBeenCalledTimes(2))
  expect(sent.mock.calls[1][0].requestIds).toEqual([otherRequest])
  await waitFor(() =>
    expect(within(screen.getByRole('region', { name: 'Result for each item' })).getAllByText('Approved')).toHaveLength(
      2
    )
  )
})

it('checks every queue page and never offers an unassigned item', async () => {
  const pages: number[] = []
  server.use(
    http.get('*/api/v1/need-decisions', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page'))
      pages.push(page)
      return HttpResponse.json({
        success: true,
        data: {
          items:
            page === 2
              ? [{ ...needItem, requestId: otherRequest, ticketRef: { id: ticketId, position: 2, itemCount: 2 } }]
              : [],
          pagination: { page, pageSize: 100, totalItems: 101, totalPages: 2 }
        }
      })
    })
  )
  mount(<TicketDecision ticket={ticket} kind='need' blocked={false} />)
  await screen.findByRole('checkbox', { name: 'Select item 2' })
  expect(screen.queryByRole('checkbox', { name: 'Select item 1' })).not.toBeInTheDocument()
  expect(pages).toEqual([1, 2])
})

it('does not let a requester decide their own ticket', async () => {
  server.use(
    http.get('*/api/v1/me', () =>
      HttpResponse.json({
        success: true,
        data: { ...managerProfile, employee: { ...managerProfile.employee, id: employeeId } }
      })
    )
  )
  mount(<TicketView id={ticketId} decisionKind='need' onOpenRequest={vi.fn()} />)
  await screen.findByText('Design Pro')
  expect(screen.queryByText('Decision for selected items')).not.toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Withdraw eligible items' })).toBeInTheDocument()
})

it('uses the spend decision route and checklist only for assigned one-step items', async () => {
  const spendTicket: TicketResponseDtoDataTicket = {
    ...ticket,
    items: [
      { ...ticket.items[0], routingMode: 'ONE_STEP', state: 'AWAITING_SPEND_DECISION' },
      { ...ticket.items[1], state: 'AWAITING_SPEND_DECISION' }
    ]
  }
  server.use(
    http.get('*/api/v1/spend-approvals', () =>
      HttpResponse.json(
        pageResponse(
          spendTicket.items.map((item) => ({
            requestId: item.requestId,
            routing: { mode: item.routingMode },
            ticketRef: { id: ticketId, position: item.position, itemCount: 2 }
          }))
        )
      )
    ),
    http.post('*/api/v1/request-tickets/:id/spend-decisions', async ({ request }) => {
      sent(await request.json())
      return HttpResponse.json({ success: true, data: { results: [{ requestId, outcome: 'APPROVED', reason: null }] } })
    })
  )
  mount(<TicketDecision ticket={spendTicket} kind='spend' blocked={false} />)
  await screen.findByRole('checkbox', { name: 'Select item 1' })
  expect(screen.queryByRole('checkbox', { name: 'Select item 2' })).not.toBeInTheDocument()
  await answerChecklist()
  fireEvent.click(screen.getByRole('radio', { name: 'Approve' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }))
  await waitFor(() =>
    expect(sent).toHaveBeenCalledWith({ requestIds: [requestId], decision: 'APPROVE', checklist: checklistBody('1.7') })
  )
})

it('keeps reject and return available after a No answer and requires a reason', async () => {
  server.use(
    http.post('*/api/v1/request-tickets/:id/need-decisions', async ({ request }) => {
      sent(await request.json())
      return HttpResponse.json({
        success: true,
        data: {
          results: ticket.items.map((item) => ({ requestId: item.requestId, outcome: 'RETURNED', reason: null }))
        }
      })
    })
  )
  mount(<TicketDecision ticket={ticket} kind='need' blocked={false} />)
  await screen.findByRole('checkbox', { name: 'Select item 1' })
  await answerChecklist('No')
  expect(screen.getByRole('radio', { name: 'Approve' })).toBeDisabled()
  fireEvent.click(screen.getByRole('radio', { name: 'Return for revision' }))
  fireEvent.change(screen.getByLabelText('Reason for the decision'), { target: { value: 'Please clarify the scope' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }))
  await waitFor(() => expect(sent).toHaveBeenCalled())
  expect(sent.mock.calls[0][0]).toMatchObject({
    requestIds: [requestId, otherRequest],
    decision: 'RETURN',
    reason: 'Please clarify the scope'
  })
  expect(sent.mock.calls[0][0].checklist.answers).toContainEqual({ itemCode: '1.2-02', answer: 'NO' })
})
