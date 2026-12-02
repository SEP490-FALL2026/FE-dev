import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ApprovalScreen } from '../approval-screen'
import { ApprovalQueueView } from './views/spend-queue-view'
import { ApprovalBatchView } from './views/spend-batch-view'
import { SpendCrossCheckDialog } from './components/spend-cross-check-dialog'

const batchId = '81000000-0000-4000-8000-000000000001'
const ticketId = '91000000-0000-4000-8000-000000000001'
const reqOneStep = '91000000-0000-4000-8000-000000000011'
const reqTwoStep = '91000000-0000-4000-8000-000000000012'
const reqSingle = '91000000-0000-4000-8000-000000000013'

const ticketDecideCalls: unknown[] = []
const batchDecideCalls: unknown[] = []
let batchCrossCheckOnce = false
let batchRetryableOnce = false
let batchTwoRetryableOnce = false
let ticketCrossCheckOnce = false

const server = setupServer(
  http.get('*/api/v1/me', () =>
    HttpResponse.json({
      success: true,
      data: {
        employee: { id: 'approver-1', employeeCode: 'AP01', fullName: 'Approver' },
        roles: ['SPENDING_APPROVER']
      }
    })
  ),
  http.get('*/api/v1/policies/:policyCode/steps/:stepCode', () =>
    HttpResponse.json({
      success: true,
      data: {
        policyVersionId: 'policy-1',
        step: { checklist: [{ code: '1.7-08', text: 'Check overlap', check: 'PERSON' }] }
      }
    })
  ),
  http.get('*/api/v1/spend-approvals', () =>
    HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            stepId: 'step-batch',
            requestId: reqTwoStep,
            batchId,
            routing: { mode: 'VIA_HEAD', oneStepReason: null },
            ticketRef: null,
            plan: { applicationName: 'Batch App', planName: 'Enterprise' },
            softwareName: null,
            requester: { employeeId: 'req-1', employeeCode: 'E01', fullName: 'Alice' },
            beneficiary: { employeeId: 'req-1', employeeCode: 'E01', fullName: 'Alice' },
            costCenter: { id: 'cc-1', code: 'CC-ENG' },
            lineCount: 1,
            amount: { amount: '100', currency: 'USD' },
            primaryCode: 'BUDGET_OK',
            outcome: 'WITHIN_BASE',
            nextYearBudget: null,
            dueOn: '2026-12-10'
          },
          {
            stepId: 'step-ticket',
            requestId: reqOneStep,
            batchId: null,
            routing: { mode: 'ONE_STEP', oneStepReason: 'REQUESTER_IS_HEAD' },
            ticketRef: { id: ticketId, position: 1, itemCount: 1 },
            plan: { applicationName: 'Ticket App', planName: 'Pro' },
            softwareName: null,
            requester: { employeeId: 'req-2', employeeCode: 'E02', fullName: 'Bob' },
            beneficiary: { employeeId: 'req-2', employeeCode: 'E02', fullName: 'Bob' },
            costCenter: { id: 'cc-1', code: 'CC-ENG' },
            lineCount: 1,
            amount: { amount: '200', currency: 'USD' },
            primaryCode: 'BUDGET_OK',
            outcome: 'WITHIN_BASE',
            nextYearBudget: null,
            dueOn: '2026-12-10'
          },
          {
            stepId: 'step-single',
            requestId: reqSingle,
            batchId: null,
            routing: { mode: 'ONE_STEP', oneStepReason: 'REQUESTER_IS_HEAD' },
            ticketRef: null,
            plan: { applicationName: 'Solo App', planName: 'Starter' },
            softwareName: null,
            requester: { employeeId: 'req-3', employeeCode: 'E03', fullName: 'Carol' },
            beneficiary: { employeeId: 'req-3', employeeCode: 'E03', fullName: 'Carol' },
            costCenter: { id: 'cc-1', code: 'CC-ENG' },
            lineCount: 1,
            amount: { amount: '50', currency: 'USD' },
            primaryCode: 'BUDGET_OK',
            outcome: 'WITHIN_BASE',
            nextYearBudget: null,
            dueOn: '2026-12-10'
          }
        ],
        pagination: { page: 1, pageSize: 20, totalItems: 3, totalPages: 1 }
      }
    })
  ),
  http.get('*/api/v1/spend-batches', () =>
    HttpResponse.json({
      success: true,
      data: {
        items: [{ id: batchId, department: { id: 'dept-1', code: 'CC-ENG', name: 'Engineering' } }],
        pagination: { page: 1, pageSize: 1, totalItems: 1, totalPages: 1 }
      }
    })
  ),
  http.get(`*/api/v1/spend-batches/${batchId}`, () =>
    HttpResponse.json({
      success: true,
      data: {
        batch: {
          id: batchId,
          department: { id: 'dept-1', code: 'CC-ENG' },
          submittedBy: { employeeId: 'mgr-1', employeeCode: 'M01', fullName: 'Manager One' },
          submittedAt: '2026-11-01T00:00:00Z',
          itemCount: 2
        }
      }
    })
  ),
  http.get(`*/api/v1/spend-batches/${batchId}/items`, () =>
    HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            requestId: reqTwoStep,
            position: 1,
            outcome: 'SENT_TO_APPROVER',
            stopReason: null,
            leftReason: null,
            leftAt: null,
            requestState: 'AWAITING_SPEND_DECISION'
          },
          {
            requestId: reqSingle,
            position: 2,
            outcome: 'SENT_TO_APPROVER',
            stopReason: null,
            leftReason: null,
            leftAt: null,
            requestState: 'AWAITING_SPEND_DECISION'
          }
        ],
        pagination: { page: 1, pageSize: 50, totalItems: 2, totalPages: 1 }
      }
    })
  ),
  http.post(`*/api/v1/spend-batches/${batchId}/decisions`, async ({ request }) => {
    const body = (await request.json()) as { requestIds?: string[]; confirmations?: unknown[] }
    batchDecideCalls.push(body)
    if (batchCrossCheckOnce && !body.confirmations) {
      return HttpResponse.json({
        success: true,
        data: {
          results: [
            {
              requestId: reqTwoStep,
              outcome: 'SKIPPED',
              reason: 'CROSS_CHECK_UNCONFIRMED',
              mismatches: [
                { questionCode: '1.7-08', factCode: 'SAME_GROUP_HELD', heldPlanName: 'Sketch', groupName: 'Design' }
              ]
            },
            {
              requestId: reqSingle,
              outcome: 'SKIPPED',
              reason: 'CROSS_CHECK_PENDING'
            }
          ]
        }
      })
    }
    if (batchTwoRetryableOnce && batchDecideCalls.length === 1) {
      return HttpResponse.json({
        success: true,
        data: {
          results: [
            { requestId: reqTwoStep, outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' },
            { requestId: reqSingle, outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' }
          ]
        }
      })
    }
    if (batchRetryableOnce && batchDecideCalls.length === 1) {
      return HttpResponse.json({
        success: true,
        data: {
          results: [
            { requestId: reqTwoStep, outcome: 'APPROVED', reason: null },
            { requestId: reqSingle, outcome: 'RETRYABLE', reason: 'TRANSIENT_FAILURE' }
          ]
        }
      })
    }
    return HttpResponse.json({
      success: true,
      data: {
        results: (body.requestIds ?? []).map((id) => ({ requestId: id, outcome: 'APPROVED', reason: null }))
      }
    })
  }),
  http.get(`*/api/v1/request-tickets/${ticketId}`, () =>
    HttpResponse.json({
      success: true,
      data: {
        ticket: {
          id: ticketId,
          status: 'IN_PROGRESS',
          submittedAt: '2026-11-01T00:00:00Z',
          requester: { employeeId: 'req-2', employeeCode: 'E02', fullName: 'Bob' },
          department: { id: 'dept-1', name: 'Engineering' },
          items: [
            {
              position: 1,
              requestId: reqOneStep,
              plan: { id: 'p-1', name: 'Ticket App Pro' },
              state: 'AWAITING_SPEND_DECISION',
              termMonths: 12,
              routingMode: 'ONE_STEP',
              latestReply: null
            },
            {
              position: 2,
              requestId: reqTwoStep,
              plan: { id: 'p-2', name: 'Batch App Enterprise' },
              state: 'AWAITING_SPEND_DECISION',
              termMonths: 12,
              routingMode: 'TWO_STEP',
              latestReply: null
            }
          ]
        }
      }
    })
  ),
  http.get(`*/api/v1/request-tickets/${ticketId}/decision-analysis`, () =>
    HttpResponse.json({
      success: true,
      data: {
        analysis: {
          analysisId: 'ticket-analysis-99',
          level: 'CONSIDER',
          modelStatus: 'DONE',
          simulated: false,
          provisional: false,
          policyChecks: [],
          findings: [],
          facts: [],
          questions: [],
          pairs: []
        }
      }
    })
  ),
  http.post(`*/api/v1/request-tickets/${ticketId}/spend-decisions`, async ({ request }) => {
    const body = (await request.json()) as { requestIds: string[]; confirmations?: unknown[] }
    ticketDecideCalls.push(body)
    if (ticketCrossCheckOnce && !body.confirmations) {
      return HttpResponse.json({
        success: true,
        data: {
          results: [
            {
              requestId: reqOneStep,
              outcome: 'SKIPPED',
              reason: 'CROSS_CHECK_UNCONFIRMED',
              mismatches: [
                {
                  questionCode: '1.7-08',
                  factCode: 'SAME_GROUP_HELD',
                  heldPlanName: 'Figma Basic',
                  groupName: 'Design'
                }
              ]
            }
          ]
        }
      })
    }
    return HttpResponse.json({
      success: true,
      data: {
        results: body.requestIds.map((id) => ({ requestId: id, outcome: 'APPROVED', reason: null }))
      }
    })
  })
)

beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  ticketDecideCalls.length = 0
  batchDecideCalls.length = 0
  batchCrossCheckOnce = false
  batchRetryableOnce = false
  batchTwoRetryableOnce = false
  ticketCrossCheckOnce = false
  await setAppLanguage('en', false)
})

function renderWithProviders(ui: React.ReactNode, initialUrl = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <MemoryRouter initialEntries={[initialUrl]}>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </MemoryRouter>
  )
}

describe('Wave 1 Spending Approver flows', { timeout: 15000 }, () => {
  it('renders ApprovalBatchView when ApprovalScreen tab is batch', async () => {
    renderWithProviders(
      <ApprovalScreen
        tab='batch'
        itemId={batchId}
        displayName='Approver'
        formatCurrency={String}
        onSelectTab={vi.fn()}
      />
    )
    expect(await screen.findByText('Decide a spend submission')).toBeInTheDocument()
    expect(await screen.findByText('Manager One')).toBeInTheDocument()
  })

  it('routes batchId, ticketId, and single requestId correctly from ApprovalQueueView', async () => {
    const onSelectTab = vi.fn()
    renderWithProviders(<ApprovalQueueView onSelectTab={onSelectTab} />)
    await screen.findAllByText('Batch App')
    const openButtons = screen.getAllByRole('button', { name: 'View details' })
    fireEvent.click(openButtons[0])
    expect(onSelectTab).toHaveBeenLastCalledWith('batch', { id: batchId })

    fireEvent.click(openButtons[1])
    expect(onSelectTab).toHaveBeenLastCalledWith('queue', { ticketId })

    fireEvent.click(openButtons[2])
    expect(onSelectTab).toHaveBeenLastCalledWith('request', { id: reqSingle })
  })

  it('decides ONE_STEP ticket items via requestTicketSpendDecide, shows USE_BATCH for TWO_STEP, and handles 1.7-08 cross-check + analysisId', async () => {
    ticketCrossCheckOnce = true
    const onSelectTab = vi.fn()
    renderWithProviders(
      <ApprovalScreen
        tab='queue'
        displayName='Approver'
        formatCurrency={String}
        onSelectTab={onSelectTab}
      />,
      `/?ticketId=${ticketId}`
    )
    expect(await screen.findByText('Ticket App Pro')).toBeInTheDocument()
    expect(screen.getByText('This item must be decided through its spend batch')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open spend submission' }))
    expect(onSelectTab).toHaveBeenCalledWith('batch', { id: batchId })

    fireEvent.click(screen.getByRole('button', { name: 'Run assessment' }))
    await screen.findByText('Consider')

    fireEvent.click(await screen.findByRole('radio', { name: 'Yes' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Approve' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }))

    await screen.findByText('Confirm policy cross-check mismatch')
    fireEvent.click(
      screen.getByRole('checkbox', {
        name: 'I have reviewed this mismatch and confirm proceeding with approval.'
      })
    )
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and submit' }))

    await waitFor(() => expect(ticketDecideCalls).toHaveLength(2))
    expect(ticketDecideCalls[1]).toMatchObject({
      requestIds: [reqOneStep],
      decision: 'APPROVE',
      analysisId: 'ticket-analysis-99',
      confirmations: [{ requestId: reqOneStep, questionCode: '1.7-08' }]
    })
  })

  it('opens SpendCrossCheckDialog on batch CROSS_CHECK_UNCONFIRMED and resubmits with confirmations', async () => {
    batchCrossCheckOnce = true
    renderWithProviders(<ApprovalBatchView itemId={batchId} onSelectTab={vi.fn()} />)
    fireEvent.click((await screen.findAllByRole('checkbox', { name: 'Select request #1' }))[0])
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Select request #2' })[0])
    fireEvent.click(
      screen.getByRole('checkbox', {
        name: 'I have read and agree to everything (answers Yes to every checklist question).'
      })
    )
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/Sketch/)).toBeInTheDocument()
    fireEvent.click(
      within(dialog).getByRole('checkbox', {
        name: 'I have reviewed this mismatch and confirm proceeding with approval.'
      })
    )
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm and submit' }))
    await waitFor(() => expect(batchDecideCalls).toHaveLength(2))
    expect(batchDecideCalls[1]).toMatchObject({
      requestIds: [reqTwoStep, reqSingle],
      confirmations: [{ requestId: reqTwoStep, questionCode: '1.7-08' }]
    })
  })

  it('offers a per-row Retry button for RETRYABLE batch rows', async () => {
    batchRetryableOnce = true
    renderWithProviders(<ApprovalBatchView itemId={batchId} onSelectTab={vi.fn()} />)
    fireEvent.click((await screen.findAllByRole('checkbox', { name: 'Select request #1' }))[0])
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Select request #2' })[0])
    fireEvent.click(
      screen.getByRole('checkbox', {
        name: 'I have read and agree to everything (answers Yes to every checklist question).'
      })
    )
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    const retryButtons = await screen.findAllByRole('button', { name: 'Retry' })
    expect(retryButtons.length).toBeGreaterThan(0)
    fireEvent.click(retryButtons[0])
    await waitFor(() => expect(batchDecideCalls).toHaveLength(2))
    expect(batchDecideCalls[1]).toMatchObject({ requestIds: [reqSingle] })
  })

  it('keeps retryDecision alive for remaining RETRYABLE rows after retrying one row succeeds', async () => {
    batchTwoRetryableOnce = true
    renderWithProviders(<ApprovalBatchView itemId={batchId} onSelectTab={vi.fn()} />)
    fireEvent.click((await screen.findAllByRole('checkbox', { name: 'Select request #1' }))[0])
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Select request #2' })[0])
    fireEvent.click(
      screen.getByRole('checkbox', {
        name: 'I have read and agree to everything (answers Yes to every checklist question).'
      })
    )
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))

    const initialRetryButtons = await screen.findAllByRole('button', { name: 'Retry' })
    expect(initialRetryButtons.length).toBeGreaterThanOrEqual(2)

    // Retry first row -> succeeds, second row must remain retryable
    fireEvent.click(initialRetryButtons[0])
    await waitFor(() => expect(batchDecideCalls).toHaveLength(2))
    expect(batchDecideCalls[1]).toMatchObject({ requestIds: [reqTwoStep] })

    const remainingRetryButtons = await screen.findAllByRole('button', { name: 'Retry' })
    expect(remainingRetryButtons.length).toBeGreaterThanOrEqual(1)
    expect(remainingRetryButtons[0]).toBeEnabled()

    // Retry second row -> succeeds
    fireEvent.click(remainingRetryButtons[0])
    await waitFor(() => expect(batchDecideCalls).toHaveLength(3))
    expect(batchDecideCalls[2]).toMatchObject({ requestIds: [reqSingle] })
  }, 15000)

  it('resets SpendCrossCheckDialog checkboxes and notes when items prop changes while mounted', () => {
    const firstItems = [{ requestId: reqTwoStep, questionCode: '1.7-08', heldPlanName: 'Sketch', groupName: 'Design' }]
    const secondItems = [{ requestId: reqSingle, questionCode: '1.7-08', heldPlanName: 'Miro', groupName: 'Whiteboard' }]
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const onClose = vi.fn()
    const onConfirm = vi.fn()
    const { rerender } = render(
      <SpendCrossCheckDialog items={firstItems} busy={false} onClose={onClose} onConfirm={onConfirm} />,
      { wrapper }
    )
    const checkbox = screen.getByRole('checkbox', {
      name: 'I have reviewed this mismatch and confirm proceeding with approval.'
    })
    const note = screen.getByRole('textbox', { name: 'Confirmation note (optional)' })
    fireEvent.click(checkbox)
    fireEvent.change(note, { target: { value: 'Old note' } })
    expect(checkbox).toBeChecked()
    expect(note).toHaveValue('Old note')

    rerender(<SpendCrossCheckDialog items={secondItems} busy={false} onClose={onClose} onConfirm={onConfirm} />)
    expect(
      screen.getByRole('checkbox', {
        name: 'I have reviewed this mismatch and confirm proceeding with approval.'
      })
    ).not.toBeChecked()
    expect(screen.getByRole('textbox', { name: 'Confirmation note (optional)' })).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Confirm and submit' })).toBeDisabled()
  })
})
