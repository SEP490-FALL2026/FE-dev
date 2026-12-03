import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { apiClient } from '~/shared/api/axios-client'
import { ManagerDecisionAnalysis } from './components/manager-decision-analysis'

const server = setupServer(http.get('*/api/v1/me', () => HttpResponse.json({ data: {} })))
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function assessment(overrides: Record<string, unknown> = {}) {
  return {
    analysisId: 'analysis-1',
    level: 'CONSIDER',
    levelLabel: 'Consider',
    modelStatus: 'DONE',
    simulated: false,
    provisional: false,
    sourcesChecked: { done: 1, total: 1 },
    policyPassed: { passed: 0, total: 0 },
    invocationId: null,
    findings: [],
    policyChecks: [],
    facts: [],
    questions: [],
    ...overrides
  }
}

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
}

it('shows item labels and quotations without exposing ticket item identifiers', async () => {
  await setAppLanguage('en', false)
  server.use(
    http.get('*/api/v1/request-tickets/:id/decision-analysis', () =>
      HttpResponse.json({
        data: {
          analysis: assessment({
            ticketId: 'ticket-1',
            pairs: [
              {
                requestIdA: 'request-a',
                requestIdB: 'request-b',
                relation: 'DISTINCT',
                quoteA: 'Create product designs',
                quoteB: 'Analyze the production data'
              }
            ]
          })
        }
      })
    )
  )
  render(<ManagerDecisionAnalysis id='ticket-1' ticket />, { wrapper: wrapper() })
  expect(await screen.findByText(/Create product designs/)).toBeVisible()
  expect(screen.getByText(/Analyze the production data/)).toBeVisible()
  expect(screen.queryByText(/request-a|request-b/)).not.toBeInTheDocument()
  expect(screen.getByText('Item 1')).toBeVisible()
  expect(screen.getByText('Item 2')).toBeVisible()
})

it('hides request identifiers in ticket findings, questions, checks, and facts', async () => {
  await setAppLanguage('en', false)
  const requestId = 'e8308b33-197c-4730-9a26-642fef8bfb46'
  server.use(
    http.get('*/api/v1/request-tickets/:id/decision-analysis', () =>
      HttpResponse.json({
        data: {
          analysis: assessment({
            ticketId: 'ticket-1',
            pairs: [],
            findings: [{ requestId, code: 'REVIEW', sentence: 'Review this item', aiReading: null }],
            questions: [{ requestId, text: 'What work is planned?', byModel: false }],
            policyChecks: [{ requestId, questionCode: '1.2-08', result: 'PASS' }],
            facts: [
              {
                requestId,
                code: 'BUDGET',
                label: 'Budget available',
                sourceKind: 'budgets',
                sourceRoute: null,
                computedAt: '2026-12-01T10:00:00Z'
              }
            ]
          })
        }
      })
    )
  )
  render(<ManagerDecisionAnalysis id='ticket-1' ticket />, { wrapper: wrapper() })
  await screen.findByText('Review this item')
  fireEvent.click(screen.getByText('View evidence and checks'))
  expect(screen.queryAllByText(new RegExp(requestId))).toHaveLength(0)
  expect(screen.getAllByText(/Item 1/).length).toBeGreaterThan(0)
})

it('shows the source and computation time of a supporting fact', async () => {
  await setAppLanguage('en', false)
  server.use(
    http.get('*/api/v1/access-requests/:id/decision-analysis', () =>
      HttpResponse.json({
        data: {
          analysis: assessment({
            facts: [
              {
                code: 'BUDGET',
                label: 'Budget available',
                sourceKind: 'budgets',
                sourceRoute: null,
                computedAt: '2026-12-01T10:00:00.000Z'
              }
            ]
          })
        }
      })
    )
  )
  render(<ManagerDecisionAnalysis id='request-1' />, { wrapper: wrapper() })
  await screen.findByText('Budget available')
  fireEvent.click(screen.getByText('View evidence and checks'))
  expect(screen.getByText(/budgets/)).toBeVisible()
  expect(screen.getByText(/2026/)).toBeVisible()
})

it('clears the previous analysis ID while loading another beneficiary', async () => {
  await setAppLanguage('en', false)
  let releaseSecond: (() => void) | undefined
  server.use(
    http.get('*/api/v1/access-requests/:id/decision-analysis', async ({ request }) => {
      if (new URL(request.url).searchParams.get('employeeId') === 'employee-2') {
        await new Promise<void>((resolve) => {
          releaseSecond = resolve
        })
        return HttpResponse.json({ data: { analysis: assessment({ analysisId: 'analysis-2' }) } })
      }
      return HttpResponse.json({ data: { analysis: assessment() } })
    })
  )
  const onAnalysisId = vi.fn()
  const view = render(<ManagerDecisionAnalysis id='request-1' employeeId='employee-1' onAnalysisId={onAnalysisId} />, {
    wrapper: wrapper()
  })
  await waitFor(() => expect(onAnalysisId).toHaveBeenLastCalledWith('analysis-1'))
  view.rerender(<ManagerDecisionAnalysis id='request-1' employeeId='employee-2' onAnalysisId={onAnalysisId} />)
  await waitFor(() => expect(onAnalysisId).toHaveBeenLastCalledWith(null))
  await waitFor(() => expect(releaseSecond).toBeDefined())
  releaseSecond?.()
  await waitFor(() => expect(onAnalysisId).toHaveBeenLastCalledWith('analysis-2'))
})

it('keeps feedback locked after closing and reopening the same assessment', async () => {
  await setAppLanguage('en', false)
  server.use(
    http.get('*/api/v1/access-requests/:id/decision-analysis', () =>
      HttpResponse.json({
        data: {
          analysis: assessment({
            findings: [{ code: 'DUP_HELD', sentence: 'Equivalent tool exists', aiReading: null }]
          })
        }
      })
    ),
    http.post('*/api/v1/access-requests/:id/decision-analysis/feedback', () =>
      HttpResponse.json({ data: { feedbackId: 'feedback-1' } }, { status: 201 })
    )
  )
  render(<ManagerDecisionAnalysis id='request-1' />, { wrapper: wrapper() })
  await screen.findByText('Equivalent tool exists')
  fireEvent.click(screen.getByText('Give feedback'))
  fireEvent.click(screen.getByRole('button', { name: 'Useful' }))
  await screen.findByText('Feedback recorded')
  fireEvent.click(screen.getByRole('button', { name: 'Hide decision assessment' }))
  fireEvent.click(screen.getByRole('button', { name: 'View decision assessment' }))
  await screen.findByText('Equivalent tool exists')
  fireEvent.click(screen.getByText('Feedback recorded'))
  expect(screen.getByRole('button', { name: 'Useful' })).toBeDisabled()
})

it('stops offering a retry and clears the audit ID when the caller no longer holds the step', async () => {
  await setAppLanguage('en', false)
  server.use(
    http.get('*/api/v1/access-requests/:id/decision-analysis', () =>
      HttpResponse.json(
        {
          error: { code: 'DECISION_ANALYSIS.NOT_STEP_HOLDER' }
        },
        { status: 403 }
      )
    )
  )
  const onAnalysisId = vi.fn()
  render(<ManagerDecisionAnalysis id='request-1' onAnalysisId={onAnalysisId} />, { wrapper: wrapper() })
  await screen.findByRole('alert')
  expect(onAnalysisId).toHaveBeenLastCalledWith(null)
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
})

it('polls a pending assessment and replaces it when the model completes', async () => {
  await setAppLanguage('en', false)
  let reads = 0
  const onAnalysisId = vi.fn()
  server.use(
    http.get('*/api/v1/access-requests/:id/decision-analysis', () => {
      reads += 1
      return HttpResponse.json({
        data: {
          analysis: assessment(
            reads === 1
              ? { analysisId: 'pending-id', modelStatus: 'PENDING' }
              : {
                  analysisId: 'completed-id',
                  findings: [{ code: 'DONE', sentence: 'Finished analysis', aiReading: null }]
                }
          )
        }
      })
    })
  )
  render(<ManagerDecisionAnalysis id='request-1' onAnalysisId={onAnalysisId} />, { wrapper: wrapper() })
  await screen.findByText('Analysis pending; you can still decide.')
  expect(await screen.findByText('Finished analysis', {}, { timeout: 6000 })).toBeVisible()
  expect(onAnalysisId).toHaveBeenLastCalledWith('completed-id')
  expect(reads).toBe(2)
}, 8000)

it('cancels an in-flight assessment read when the card is closed', async () => {
  await setAppLanguage('en', false)
  let signal: AbortSignal | undefined
  let started = false
  const interceptor = apiClient.interceptors.request.use((config) => {
    if (config.url?.includes('/decision-analysis')) signal = config.signal as AbortSignal
    return config
  })
  let release: (() => void) | undefined
  server.use(
    http.get('*/api/v1/access-requests/:id/decision-analysis', async () => {
      started = true
      await new Promise<void>((resolve) => {
        release = resolve
      })
      return HttpResponse.json({ data: { analysis: assessment() } })
    })
  )
  render(<ManagerDecisionAnalysis id='request-1' />, { wrapper: wrapper() })
  await waitFor(() => expect(started).toBe(true))
  fireEvent.click(screen.getByRole('button', { name: 'Hide decision assessment' }))
  await waitFor(() => expect(signal?.aborted).toBe(true))
  release?.()
  apiClient.interceptors.request.eject(interceptor)
})

it('reloads an obsolete assessment after feedback returns not found without repeating the write', async () => {
  await setAppLanguage('en', false)
  let reads = 0
  let writes = 0
  server.use(
    http.get('*/api/v1/access-requests/:id/decision-analysis', () => {
      reads += 1
      return HttpResponse.json({
        data: {
          analysis: assessment({
            analysisId: reads === 1 ? 'old-id' : 'new-id',
            findings: [{ code: 'DUP_HELD', sentence: reads === 1 ? 'Old finding' : 'Updated finding', aiReading: null }]
          })
        }
      })
    }),
    http.post('*/api/v1/access-requests/:id/decision-analysis/feedback', () => {
      writes += 1
      return HttpResponse.json({ error: { code: 'DECISION_ANALYSIS.NOT_FOUND' } }, { status: 404 })
    })
  )
  render(<ManagerDecisionAnalysis id='request-1' />, { wrapper: wrapper() })
  await screen.findByText('Old finding')
  fireEvent.click(screen.getByText('Give feedback'))
  fireEvent.click(screen.getByRole('button', { name: 'Useful' }))
  expect(await screen.findByText('Updated finding')).toBeVisible()
  expect(writes).toBe(1)
})
