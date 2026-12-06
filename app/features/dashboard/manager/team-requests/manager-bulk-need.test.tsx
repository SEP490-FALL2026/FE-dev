import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { needItem } from '../../../../../test/fixtures/manager-integration'
import { managerId, managerRequest } from '../../../../../test/fixtures/manager-api'
import { employeeId, pageResponse, person, planId, requestId } from '../../../../../test/fixtures/employee-api'
import { answerChecklist, checklistBody, policyStepHandlers } from '../../../../../test/fixtures/policy'
import { ManagerNeedQueue } from './components/manager-need-queue'
import { ManagerTicketNeedDecision } from './components/manager-ticket-need-decision'
import { submitManagerNeedSelection, type NeedQueueItem } from './hooks/submit-manager-need-selection'
import { readCrossCheck } from './hooks/need-cross-check'

const otherId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const ticketId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const second: NeedQueueItem = {
  ...needItem,
  requestId: otherId,
  stepId: otherId,
  plan: { ...needItem.plan!, applicationName: 'Other tool' }
}
const sent = vi.fn()
let remaining = [needItem, second]
const server = setupServer(
  ...policyStepHandlers,
  http.get('*/api/v1/decision-analyses', () =>
    HttpResponse.json({
      data: { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 }, truncated: false }
    })
  ),
  http.get('*/api/v1/need-decisions', () => HttpResponse.json(pageResponse(remaining))),
  http.post('*/api/v1/access-requests/:id/need-decision', async ({ request, params }) => {
    sent(params.id, await request.json())
    remaining = remaining.filter((row) => row.requestId !== params.id)
    return HttpResponse.json({ success: true, data: { request: { ...managerRequest, id: params.id } } })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  sent.mockClear()
  remaining = [needItem, second]
  await setAppLanguage('en', false)
})
function mount() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ManagerNeedQueue employeeId={managerId} onOpen={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}
const decision = {
  decision: 'APPROVE' as const,
  checklist: {
    ...checklistBody('1.2'),
    answers: checklistBody('1.2').answers.map((item) => ({ ...item, answer: 'YES' as const }))
  }
}

it('shows ticket choices and policy inline and sends only selected software after confirmation', async () => {
  remaining = [needItem, second].map((row, index) => ({
    ...row,
    ticketRef: { id: ticketId, position: index + 1, itemCount: 2 }
  }))
  const batch = vi.fn()
  server.use(
    http.post('*/api/v1/request-tickets/:id/need-decisions', async ({ request }) => {
      const body = await request.json()
      batch(body)
      return HttpResponse.json({ success: true, data: { results: [{ requestId, outcome: 'APPROVED', reason: null }] } })
    })
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ManagerTicketNeedDecision id={ticketId} employeeId={managerId} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('checkbox', { name: /Other tool/ }))
  expect(screen.queryByRole('button', { name: 'View decision assessment' })).not.toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'Approve need' })).toBeChecked()
  expect(screen.getByRole('radio', { name: 'Reject need' })).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'Return' })).toBeInTheDocument()
  await answerChecklist()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  expect(batch).not.toHaveBeenCalled()
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(batch).toHaveBeenCalledOnce())
  expect(batch).toHaveBeenCalledWith(expect.objectContaining({ decision: 'APPROVE', requestIds: [requestId] }))
})

it('passes the viewed assessment for each independent request without leaking IDs to other requests', async () => {
  const unseen: NeedQueueItem = { ...second, requestId: planId, stepId: planId }
  const viewed = { [needItem.stepId]: 'analysis-a', [second.stepId]: 'analysis-b' }
  remaining = [needItem, second, unseen]
  await submitManagerNeedSelection(
    [needItem, second, unseen],
    { ...decision, analysisId: 'unrelated' },
    managerId,
    new Set(),
    vi.fn(),
    undefined,
    viewed
  )
  expect(sent).toHaveBeenCalledWith(requestId, { ...decision, analysisId: 'analysis-a' })
  expect(sent).toHaveBeenCalledWith(otherId, { ...decision, analysisId: 'analysis-b' })
  expect(sent).toHaveBeenCalledWith(planId, decision)
})

it('carries a viewed card from the analysis queue to the selected request decision', async () => {
  server.use(
    http.get('*/api/v1/decision-analyses', () =>
      HttpResponse.json({
        data: {
          items: [
            {
              requestId,
              employeeId: null,
              stepKind: 'NEED',
              level: 'CONSIDER',
              provisional: false,
              mainFinding: null,
              policyPassed: { passed: 0, total: 0 }
            }
          ],
          pagination: { totalPages: 1 },
          truncated: false
        }
      })
    ),
    http.get('*/api/v1/access-requests/:id/decision-analysis', () =>
      HttpResponse.json({
        data: {
          analysis: {
            analysisId: 'analysis-viewed',
            level: 'CONSIDER',
            modelStatus: 'OFF',
            simulated: false,
            provisional: true,
            policyPassed: { passed: 0, total: 0 },
            policyChecks: [],
            facts: [],
            findings: [],
            questions: []
          }
        }
      })
    )
  )
  mount()
  await screen.findByText('Test Software')
  fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
  const analysisDialog = within(screen.getByRole('dialog'))
  fireEvent.click(await analysisDialog.findByRole('button', { name: 'Run assessment' }))
  await analysisDialog.findByText('Model assistance is off; rule checks remain available.')
  fireEvent.click(analysisDialog.getByRole('button', { name: 'Close' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select requests on this page' }))
  fireEvent.click(screen.getByRole('button', { name: 'Review selected requests' }))
  await answerChecklist()
  const dialog = within(screen.getByRole('dialog'))
  fireEvent.click(dialog.getByRole('radio', { name: 'Approve need' }))
  fireEvent.click(dialog.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(sent).toHaveBeenCalledTimes(2))
  expect(sent).toHaveBeenCalledWith(requestId, { ...decision, analysisId: 'analysis-viewed' })
  expect(sent).toHaveBeenCalledWith(otherId, decision)
})

it('keeps cross-check pending ticket items retryable and resends the original selection with confirmations', async () => {
  const rows = [needItem, second].map((row, index) => ({
    ...row,
    ticketRef: { id: ticketId, position: index + 1, itemCount: 2 }
  })) as NeedQueueItem[]
  const calls: unknown[] = []
  server.use(
    http.post('*/api/v1/request-tickets/:id/need-decisions', async ({ request }) => {
      const body = (await request.json()) as { confirmations?: unknown[] }
      calls.push(body)
      return HttpResponse.json({
        success: true,
        data: {
          results: body.confirmations
            ? rows.map((row) => ({ requestId: row.requestId, outcome: 'APPROVED', reason: null }))
            : [
                {
                  requestId,
                  outcome: 'SKIPPED',
                  reason: 'CROSS_CHECK_UNCONFIRMED',
                  mismatches: [
                    {
                      questionCode: '1.2-08',
                      factCode: 'SAME_GROUP_HELD',
                      heldPlanName: 'Existing',
                      groupName: 'Design'
                    }
                  ]
                },
                { requestId: otherId, outcome: 'SKIPPED', reason: 'CROSS_CHECK_PENDING' }
              ]
        }
      })
    })
  )
  const settled = new Set<string>()
  let mismatch: ReturnType<typeof readCrossCheck> = null
  try {
    await submitManagerNeedSelection(rows, decision, managerId, settled, vi.fn())
  } catch (error) {
    mismatch = readCrossCheck(error)
  }
  expect(mismatch).toHaveLength(1)
  expect(settled.size).toBe(0)
  await submitManagerNeedSelection(rows, { ...decision, confirmations: mismatch! }, managerId, settled, vi.fn())
  expect(calls[1]).toEqual({
    ...decision,
    requestIds: [requestId, otherId],
    confirmations: [{ requestId, questionCode: '1.2-08' }]
  })
  expect(settled.size).toBe(2)
})

it('removes the empty approval column and exposes selection plus a policy-gated bulk action', async () => {
  mount()
  await screen.findByText('Test Software')
  expect(screen.queryByRole('columnheader', { name: 'Need approvals' })).not.toBeInTheDocument()
  const open = screen.getByRole('button', { name: 'Review selected requests' })
  expect(open).toBeDisabled()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select requests on this page' }))
  expect(screen.getByText('2 selected')).toBeVisible()
  fireEvent.click(open)
  const dialog = within(screen.getByRole('dialog'))
  const confirm = dialog.getByRole('button', { name: 'Confirm' })
  expect(confirm).toBeDisabled()
  await answerChecklist()
  fireEvent.click(dialog.getByRole('radio', { name: 'Approve need' }))
  fireEvent.click(confirm)
  fireEvent.click(confirm)
  await waitFor(() => expect(sent).toHaveBeenCalledTimes(2))
  expect(sent).toHaveBeenCalledWith(requestId, decision)
  expect(sent).toHaveBeenCalledWith(otherId, decision)
  expect(await dialog.findAllByText('Approved')).toHaveLength(2)
  await waitFor(() => expect(screen.queryByText('Test Software')).not.toBeInTheDocument())
})

it('locks approval when any checklist answer is No', async () => {
  mount()
  await screen.findByText('Test Software')
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select requests on this page' }))
  fireEvent.click(screen.getByRole('button', { name: 'Review selected requests' }))
  await answerChecklist('No')
  expect(within(screen.getByRole('dialog')).getByRole('radio', { name: 'Approve need' })).toBeDisabled()
  expect(sent).not.toHaveBeenCalled()
})

it('stops after an uncertain write and locks another bulk send until the result is checked', async () => {
  const calls = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests/:id/need-decision', () => {
      calls()
      return HttpResponse.error()
    })
  )
  mount()
  await screen.findByText('Test Software')
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select requests on this page' }))
  fireEvent.click(screen.getByRole('button', { name: 'Review selected requests' }))
  await answerChecklist()
  const dialog = within(screen.getByRole('dialog'))
  fireEvent.click(dialog.getByRole('radio', { name: 'Approve need' }))
  fireEvent.click(dialog.getByRole('button', { name: 'Confirm' }))
  await dialog.findByRole('button', { name: 'Reload to check the result' })
  const confirm = dialog.getByRole('button', { name: 'Confirm' })
  expect(confirm).toBeDisabled()
  fireEvent.click(confirm)
  expect(calls).toHaveBeenCalledOnce()
})

it('sends same-ticket requests through the generated batch route in ticket order', async () => {
  const batch = vi.fn()
  server.use(
    http.post('*/api/v1/request-tickets/:id/need-decisions', async ({ request }) => {
      const body = (await request.json()) as { requestIds: string[] }
      batch(body)
      return HttpResponse.json({
        success: true,
        data: { results: body.requestIds.map((id) => ({ requestId: id, outcome: 'APPROVED', reason: null })) }
      })
    })
  )
  const settled = new Set<string>()
  const result = await submitManagerNeedSelection(
    [
      { ...second, ticketRef: { id: ticketId, position: 2, itemCount: 2 } },
      { ...needItem, ticketRef: { id: ticketId, position: 1, itemCount: 2 } }
    ],
    decision,
    managerId,
    settled,
    vi.fn()
  )
  expect(result).toBe(true)
  expect(batch).toHaveBeenCalledExactlyOnceWith({ ...decision, requestIds: [requestId, otherId] })
  expect(settled.size).toBe(2)
  expect(sent).not.toHaveBeenCalled()
})

it('resends the original group lines after a cross-check, even if the list changes', async () => {
  const line = {
    employee: person,
    state: 'AWAITING_NEED',
    needStep: { state: 'PENDING', assignee: { employeeId: managerId } }
  }
  const calls: unknown[] = []
  server.use(
    http.get('*/api/v1/access-requests/:id/lines', () => HttpResponse.json(pageResponse(calls.length ? [] : [line]))),
    http.post('*/api/v1/access-requests/:id/line-need-decisions', async ({ request }) => {
      calls.push(await request.json())
      if (calls.length === 1)
        return HttpResponse.json(
          {
            error: {
              code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
              details: { mismatches: [{ employeeId, questionCode: '1.2-08' }] }
            }
          },
          { status: 422 }
        )
      return HttpResponse.json({ success: true, data: { request: { id: requestId } } })
    })
  )
  const rows = [{ ...needItem, type: 'GROUP_GRANT' as const }]
  const settled = new Set<string>()
  const snapshots = new Map()
  let mismatch: ReturnType<typeof readCrossCheck> = null
  try {
    await submitManagerNeedSelection(rows, decision, managerId, settled, vi.fn(), undefined, undefined, snapshots)
  } catch (error) {
    mismatch = readCrossCheck(error)
  }
  expect(mismatch).toHaveLength(1)
  await submitManagerNeedSelection(
    rows,
    { ...decision, confirmations: mismatch! },
    managerId,
    settled,
    vi.fn(),
    undefined,
    undefined,
    snapshots
  )
  expect(calls[1]).toEqual({ ...(calls[0] as object), confirmations: [{ employeeId, questionCode: '1.2-08' }] })
})

it('uses the group line route with all pending beneficiaries assigned to the current manager', async () => {
  const line = {
    employee: person,
    state: 'AWAITING_NEED',
    needStep: { state: 'PENDING', assignee: { employeeId: managerId } }
  }
  const group = vi.fn()
  server.use(
    http.get('*/api/v1/access-requests/:id/lines', () =>
      HttpResponse.json(
        pageResponse([
          line,
          { ...line, employee: { ...person, employeeId: planId } },
          {
            ...line,
            employee: { ...person, employeeId: otherId },
            needStep: { state: 'PENDING', assignee: { employeeId: otherId } }
          }
        ])
      )
    ),
    http.post('*/api/v1/access-requests/:id/line-need-decisions', async ({ request }) => {
      group(await request.json())
      return HttpResponse.json({ success: true, data: { request: { ...managerRequest, id: requestId } } })
    })
  )
  expect(
    await submitManagerNeedSelection([{ ...needItem, type: 'GROUP_GRANT' }], decision, managerId, new Set(), vi.fn())
  ).toBe(true)
  expect(group).toHaveBeenCalledExactlyOnceWith({
    checklist: decision.checklist,
    lines: [
      { employeeId, decision: 'APPROVE' },
      { employeeId: planId, decision: 'APPROVE' }
    ]
  })
  expect(sent).not.toHaveBeenCalled()
})

it('does not repeat confirmed decisions after a later request fails', async () => {
  let rejectSecond = true
  const calls = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests/:id/need-decision', async ({ params, request }) => {
      calls(params.id, await request.json())
      if (params.id === otherId && rejectSecond)
        return HttpResponse.json({ error: { code: 'ACCESS_REQUEST.STEP_NOT_PENDING' } }, { status: 409 })
      return HttpResponse.json({ success: true, data: { request: { ...managerRequest, id: params.id } } })
    })
  )
  const settled = new Set<string>()
  const viewed = { [needItem.stepId]: 'analysis-a', [second.stepId]: 'analysis-b' }
  await expect(
    submitManagerNeedSelection([needItem, second], decision, managerId, settled, vi.fn(), undefined, viewed)
  ).rejects.toBeDefined()
  rejectSecond = false
  expect(
    await submitManagerNeedSelection([needItem, second], decision, managerId, settled, vi.fn(), undefined, viewed)
  ).toBe(true)
  expect(calls.mock.calls.filter(([id]) => id === requestId)).toHaveLength(1)
  expect(calls.mock.calls.filter(([id]) => id === otherId)).toHaveLength(2)
  expect(calls.mock.calls.filter(([id]) => id === otherId).map(([, body]) => body)).toEqual([
    { ...decision, analysisId: 'analysis-b' },
    { ...decision, analysisId: 'analysis-b' }
  ])
})

it('stops the batch when a write has no confirmed request result', async () => {
  server.use(
    http.post('*/api/v1/access-requests/:id/need-decision', () => HttpResponse.json({ success: true, data: null }))
  )
  const settled = new Set<string>()
  expect(await submitManagerNeedSelection([needItem, second], decision, managerId, settled, vi.fn())).toBe(false)
  expect(settled.size).toBe(0)
})
