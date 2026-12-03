import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { answerChecklist, policyStepHandlers } from '../../../../../test/fixtures/policy'
import { requestId } from '../../../../../test/fixtures/employee-api'
import { ManagerNeedForm } from './components/manager-need-form'
import { ManagerDecisionAnalysis } from './components/manager-decision-analysis'
import { ManagerCrossCheck } from './components/manager-cross-check'
import { getAccessRequestDecisionAnalysisGetQueryKey } from '~/shared/api/generated/operations/ai-assist/access-request-decision-analysis-get'

const writes = vi.fn()
const server = setupServer(
  ...policyStepHandlers,
  http.get('*/api/v1/access-requests/:id/decision-analysis', () => HttpResponse.json({}, { status: 503 }))
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  writes.mockReset()
  await setAppLanguage('en', false)
})
function mount(child: React.ReactNode) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {child}
    </QueryClientProvider>
  )
}

it('uses a readable fallback when mismatch metadata has only an internal identifier', () => {
  const uuid = 'e8308b33-197c-4730-9a26-642fef8bfb46'
  mount(
    <ManagerCrossCheck
      busy={false}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
      items={[{ employeeId: uuid, questionCode: '1.2-08', heldPlanName: 'Existing plan' }]}
    />
  )
  expect(screen.queryByText(uuid)).not.toBeInTheDocument()
  expect(screen.getByText('Item 1')).toBeVisible()
})

it('shows all held plans, falls back to the legacy name, and requires every confirmation', () => {
  const onConfirm = vi.fn()
  mount(
    <ManagerCrossCheck
      busy={false}
      onClose={vi.fn()}
      onConfirm={onConfirm}
      items={[
        {
          requestId: 'request-a',
          requestName: 'Design request',
          questionCode: '1.2-08',
          heldPlanName: 'Old first',
          heldPlans: [
            { planId: 'a', planName: 'Plan A' },
            { planId: 'b', planName: 'Plan B' }
          ]
        },
        { employeeId: 'person-b', personName: 'Person B', questionCode: '1.2-08', heldPlanName: 'Legacy plan' }
      ]}
    />
  )
  expect(screen.getByText(/Plan A, Plan B/)).toBeInTheDocument()
  expect(screen.queryByText(/Old first/)).not.toBeInTheDocument()
  expect(screen.getByText(/Legacy plan/)).toBeInTheDocument()
  expect(screen.getByText('Design request')).toBeInTheDocument()
  expect(screen.getByText('Person B')).toBeInTheDocument()
  const submit = screen.getByRole('button', { name: 'Confirm and approve' })
  const checks = screen.getAllByRole('checkbox', { name: 'Confirm approval' })
  fireEvent.click(checks[0])
  expect(submit).toBeDisabled()
  fireEvent.click(checks[1])
  fireEvent.click(submit)
  expect(onConfirm).toHaveBeenCalledWith(['', ''])
})

it('replaces the viewed ID when a newer card arrives and clears it on OFF', async () => {
  const card = {
    analysisId: 'old-id',
    level: 'CONSIDER',
    modelStatus: 'PENDING',
    simulated: false,
    provisional: true,
    policyPassed: { passed: 0, total: 0 },
    policyChecks: [],
    facts: [],
    findings: [],
    questions: []
  }
  server.use(
    http.get('*/api/v1/access-requests/:id/decision-analysis', () => HttpResponse.json({ data: { analysis: card } }))
  )
  const onAnalysisId = vi.fn()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ManagerDecisionAnalysis id={requestId} onAnalysisId={onAnalysisId} />
    </QueryClientProvider>
  )
  await waitFor(() => expect(onAnalysisId).toHaveBeenLastCalledWith('old-id'))
  act(() =>
    client.setQueriesData(
      { queryKey: getAccessRequestDecisionAnalysisGetQueryKey(requestId) },
      {
        data: { analysis: { ...card, analysisId: 'new-id', modelStatus: 'DONE' } }
      }
    )
  )
  await waitFor(() => expect(onAnalysisId).toHaveBeenLastCalledWith('new-id'))
  act(() =>
    client.setQueriesData(
      { queryKey: getAccessRequestDecisionAnalysisGetQueryKey(requestId) },
      {
        data: { analysis: { ...card, analysisId: null, modelStatus: 'OFF' } }
      }
    )
  )
  await waitFor(() => expect(onAnalysisId).toHaveBeenLastCalledWith(null))
})

it('requires explicit confirmation of every mismatch and preserves the original checklist on resubmit', async () => {
  server.use(
    http.post('*/api/v1/access-requests/:id/need-decision', async ({ request }) => {
      const body = (await request.json()) as { confirmations?: unknown[] }
      writes(body)
      if (!body.confirmations)
        return HttpResponse.json(
          {
            error: {
              code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
              details: {
                mismatches: [{ requestId, questionCode: '1.2-08', heldPlanName: 'Existing plan', groupName: 'Design' }]
              }
            }
          },
          { status: 422 }
        )
      return HttpResponse.json({ success: true, data: { request: { id: requestId } } })
    })
  )
  mount(<ManagerNeedForm id={requestId} />)
  await answerChecklist()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  fireEvent.click(screen.getAllByRole('button', { name: 'Confirm' }).at(-1)!)
  const confirm = await screen.findByRole('button', { name: 'Confirm and approve' })
  expect(confirm).toBeDisabled()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Confirm approval' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Note (optional)' }), {
    target: { value: '  Replacing the old tool  ' }
  })
  fireEvent.click(confirm)
  await waitFor(() => expect(writes).toHaveBeenCalledTimes(2))
  expect(writes.mock.calls[1][0]).toEqual({
    ...writes.mock.calls[0][0],
    confirmations: [{ requestId, questionCode: '1.2-08', note: 'Replacing the old tool' }]
  })
})

it('loads queue assistance only when opened and allows a retry after an analysis failure', async () => {
  const reads = vi.fn()
  server.use(
    http.get('*/api/v1/access-requests/:id/decision-analysis', () => {
      reads()
      return HttpResponse.json({}, { status: 503 })
    })
  )
  mount(<ManagerDecisionAnalysis id={requestId} inQueue />)
  expect(reads).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Run assessment' }))
  await waitFor(() => expect(reads).toHaveBeenCalledTimes(1))
  expect(await screen.findByRole('button', { name: 'Retry' })).toBeEnabled()
})

it.each([
  {
    label: 'request',
    ticket: false,
    employeeId: undefined,
    endpoint: '*/api/v1/access-requests/:id/decision-analysis'
  },
  {
    label: 'group member',
    ticket: false,
    employeeId: 'person-1',
    endpoint: '*/api/v1/access-requests/:id/decision-analysis'
  },
  { label: 'ticket', ticket: true, employeeId: undefined, endpoint: '*/api/v1/request-tickets/:id/decision-analysis' }
])('fetches the $label assessment again when reopened within 30 seconds', async ({ ticket, employeeId, endpoint }) => {
  const reads = vi.fn()
  server.use(
    http.get(endpoint, ({ request }) => {
      reads(new URL(request.url).searchParams.get('employeeId'))
      return HttpResponse.json({
        data: {
          analysis: {
            analysisId: 'analysis-1',
            level: 'CONSIDER',
            modelStatus: 'DONE',
            simulated: false,
            provisional: false,
            policyPassed: { passed: 0, total: 0 },
            policyChecks: [],
            facts: [],
            findings: [],
            questions: []
          }
        }
      })
    })
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } })
  render(
    <QueryClientProvider client={client}>
      <ManagerDecisionAnalysis id={requestId} ticket={ticket} employeeId={employeeId} />
    </QueryClientProvider>
  )
  await waitFor(() => expect(reads).toHaveBeenCalledTimes(1))
  await screen.findByText('No points to review were recorded.')
  fireEvent.click(screen.getByRole('button', { name: 'Hide decision assessment' }))
  fireEvent.click(screen.getByRole('button', { name: 'View decision assessment' }))
  await waitFor(() => expect(reads).toHaveBeenCalledTimes(2))
  expect(reads).toHaveBeenLastCalledWith(employeeId ?? null)
})

it('sends feedback for a specific group finding and prevents duplicate feedback', async () => {
  const feedback = vi.fn()
  server.use(
    http.get('*/api/v1/access-requests/:id/decision-analysis', () =>
      HttpResponse.json({
        data: {
          analysis: {
            analysisId: 'analysis-1',
            level: 'CONSIDER',
            modelStatus: 'DONE',
            simulated: false,
            provisional: false,
            policyPassed: { passed: 0, total: 0 },
            policyChecks: [],
            facts: [],
            questions: [],
            findings: [{ code: 'DUP_HELD', sentence: 'Existing access', aiReading: null }]
          }
        }
      })
    ),
    http.post('*/api/v1/access-requests/:id/decision-analysis/feedback', async ({ request }) => {
      feedback({ params: new URL(request.url).searchParams.get('employeeId'), body: await request.json() })
      return HttpResponse.json({ data: { feedbackId: 'feedback-1' } }, { status: 201 })
    })
  )
  mount(<ManagerDecisionAnalysis id={requestId} employeeId='person-1' />)
  fireEvent.click(await screen.findByText('Give feedback'))
  const useful = await screen.findByRole('button', { name: 'Useful' })
  fireEvent.click(useful)
  await waitFor(() => expect(feedback).toHaveBeenCalledTimes(1))
  expect(feedback).toHaveBeenCalledWith({ params: 'person-1', body: { findingCode: 'DUP_HELD', verdict: 'USEFUL' } })
  await waitFor(() => expect(useful).toBeDisabled())
})
