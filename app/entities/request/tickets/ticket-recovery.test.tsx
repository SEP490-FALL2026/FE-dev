import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { setAppLanguage } from '~/shared/i18n/i18n'
import type { TicketResponseDtoDataTicket } from '~/shared/api/generated/model/request-tickets'
import {
  accessRequest,
  employeeId,
  employeeProfile,
  pageResponse,
  planId,
  requestId
} from '../../../../test/fixtures/employee-api'
import { needItem } from '../../../../test/fixtures/manager-integration'
import { answerChecklist, checklistBody, policyStepHandlers } from '../../../../test/fixtures/policy'
import { RequestRevision } from '../components/request-revision'
import { TicketDecision } from './ticket-decision'
import { TicketView } from './ticket-view'

const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const ticket: TicketResponseDtoDataTicket = {
  id,
  requester: { employeeId, employeeCode: 'E01', fullName: 'Requester' },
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
    }
  ]
}
const server = setupServer(
  ...policyStepHandlers,
  http.get('*/api/v1/me', () => HttpResponse.json({ success: true, data: employeeProfile })),
  http.get('*/api/v1/request-tickets/:id', () => HttpResponse.json({ success: true, data: { ticket } })),
  http.get('*/api/v1/need-decisions', () =>
    HttpResponse.json(pageResponse([{ ...needItem, ticketRef: { id, position: 1, itemCount: 1 } }]))
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
beforeEach(async () => {
  await setAppLanguage('en', false)
})
function mount(content: React.ReactNode) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <MemoryRouter>{content}</MemoryRouter>
    </QueryClientProvider>
  )
}

it('requires and retains a reply after the server identifies a human return', async () => {
  const writes = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests/:id/resubmission', async ({ request }) => {
      const text = await request.text()
      writes(text)
      return text
        ? HttpResponse.json({ success: true, data: { request: accessRequest } })
        : HttpResponse.json(
            { success: false, error: { code: 'ACCESS_REQUEST.REPLY_NOTE_REQUIRED', details: { returnedStepId: id } } },
            { status: 422 }
          )
    })
  )
  mount(<RequestRevision id={requestId} departmentId={employeeId} group={false} />)
  fireEvent.click(screen.getByRole('button', { name: 'Resubmit request' }))
  const reply = screen.getByRole('textbox', { name: 'Reply to the reviewer' })
  await waitFor(() => expect(reply).toBeRequired())
  expect(screen.getByRole('button', { name: 'Resubmit request' })).toBeDisabled()
  expect(writes).toHaveBeenCalledOnce()
  fireEvent.change(reply, { target: { value: '  Feedback addressed  ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Resubmit request' }))
  await waitFor(() => expect(writes).toHaveBeenCalledTimes(2))
  expect(JSON.parse(writes.mock.calls[1][0])).toEqual({ replyNote: 'Feedback addressed' })
})

it('retries an uncertain per-item decision with the identical body and keeps other decisions locked', async () => {
  const writes = vi.fn()
  server.use(
    http.post('*/api/v1/request-tickets/:id/need-decisions', async ({ request }) => {
      writes(await request.json())
      return writes.mock.calls.length === 1
        ? HttpResponse.error()
        : HttpResponse.json({ success: true, data: { results: [{ requestId, outcome: 'APPROVED', reason: null }] } })
    })
  )
  mount(<TicketDecision ticket={ticket} kind='need' blocked={false} />)
  await screen.findByRole('checkbox', { name: 'Select item 1' })
  await answerChecklist()
  fireEvent.click(screen.getByRole('radio', { name: 'Approve' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }))
  const retry = await screen.findByRole('button', { name: 'Try again' })
  expect(screen.getByRole('radio', { name: 'Reject' })).toBeDisabled()
  fireEvent.click(retry)
  await waitFor(() => expect(writes).toHaveBeenCalledTimes(2))
  expect(writes.mock.calls[0][0]).toEqual({
    requestIds: [requestId],
    decision: 'APPROVE',
    checklist: checklistBody('1.2')
  })
  expect(writes.mock.calls[1][0]).toEqual(writes.mock.calls[0][0])
})

it('shows withdrawal refusal per item without announcing success', async () => {
  const warning = vi.spyOn(toast, 'warning')
  const success = vi.spyOn(toast, 'success')
  server.use(
    http.post('*/api/v1/request-tickets/:id/withdrawal', () =>
      HttpResponse.json({
        success: true,
        data: { results: [{ requestId, outcome: 'SKIPPED', reason: 'WITHDRAWAL_AFTER_DECISION' }] }
      })
    )
  )
  mount(<TicketView id={id} onOpenRequest={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Withdraw eligible items' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }))
  await screen.findByText('A decision has already been recorded')
  expect(warning).toHaveBeenCalled()
  expect(success).not.toHaveBeenCalled()
})
