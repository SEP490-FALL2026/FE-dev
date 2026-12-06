import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { SpendAnalysisQueue } from './components/spend-analysis-queue'
import { SpendDecisionAnalysis } from './components/spend-decision-analysis'

const ticketId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const listCalls = vi.fn()
const reads = vi.fn()
const feedbackCalls = vi.fn()

const analysis = {
  analysisId: 'analysis-001',
  level: 'CONSIDER',
  modelStatus: 'DONE',
  simulated: true,
  policyChecks: [{ questionCode: '1.7-08', result: 'FAIL', factCode: 'SAME_GROUP_HELD', requestId: 'request-b' }],
  facts: [{ code: 'STOCK_FREE', label: 'Seats are available.', requestId: 'request-b' }],
  provisional: false,
  findings: [{ code: 'DUP_HELD', sentence: 'A similar tool exists.', requestId: 'request-b' }],
  questions: [],
  pairs: [
    {
      requestIdA: 'request-a',
      requestIdB: 'request-b',
      relation: 'OVERLAP',
      quoteA: 'Design tool A',
      quoteB: 'Design tool B'
    }
  ]
}

const server = setupServer(
  http.get('*/api/v1/decision-analyses', ({ request }) => {
    const url = new URL(request.url)
    listCalls({
      page: Number(url.searchParams.get('page')),
      pageSize: Number(url.searchParams.get('pageSize')),
      level: url.searchParams.get('level')
    })
    return HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            requestId: 'request-a',
            employeeId: null,
            stepKind: 'SPEND',
            ticketRef: ticketId,
            level: 'CONSIDER',
            provisional: false,
            mainFinding: { code: 'DUP_HELD', label: 'Similar tool already held' },
            policyPassed: 'FAIL'
          }
        ],
        pagination: { page: 1, pageSize: 20, totalPages: 1, totalItems: 1 },
        truncated: true
      }
    })
  }),
  http.get('*/api/v1/request-tickets/:id/decision-analysis', ({ params }) => {
    reads(params.id)
    return HttpResponse.json({ success: true, data: { analysis } })
  }),
  http.get('*/api/v1/access-requests/:id/decision-analysis', ({ request, params }) => {
    reads(params.id, new URL(request.url).searchParams.get('employeeId'))
    return HttpResponse.json({ success: true, data: { analysis: { ...analysis, findings: [] } } })
  }),
  http.post('*/api/v1/access-requests/:id/decision-analysis/feedback', async ({ request, params }) => {
    const body = await request.json()
    feedbackCalls(params.id, new URL(request.url).searchParams.get('employeeId'), body)
    return HttpResponse.json({ success: true, data: { recorded: true } }, { status: 201 })
  })
)

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  listCalls.mockReset()
  reads.mockReset()
  feedbackCalls.mockReset()
  await setAppLanguage('en', false)
})

function mount(child: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {child}
    </QueryClientProvider>
  )
}

it('calls decisionAnalysisList with level filter, shows truncated banner, and renders ticket pairs on demand', async () => {
  mount(<SpendAnalysisQueue />)
  fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
  const dialog = screen.getByRole('dialog')
  expect(await within(dialog).findByText('Similar tool already held')).toBeInTheDocument()
  expect(listCalls).toHaveBeenCalledWith({ page: 1, pageSize: 20, level: null })
  expect(
    within(dialog).getByText('Showing only the most recent analyses. Use the queue list to view all pending requests.')
  ).toBeInTheDocument()

  // Filter by level
  fireEvent.click(within(dialog).getByRole('combobox', { name: 'Filter by level' }))
  const options = within(dialog).getByRole('listbox')
  expect(options).not.toHaveClass('fixed')
  expect(options.style.left).toBe('')
  expect(options.style.top).toBe('')
  fireEvent.click(within(options).getByRole('option', { name: 'Ask more' }))
  await waitFor(() => expect(listCalls).toHaveBeenCalledWith({ page: 1, pageSize: 20, level: 'ASK_MORE' }))

  expect(reads).not.toHaveBeenCalled()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Run assessment' }))
  await waitFor(() => expect(reads).toHaveBeenCalledExactlyOnceWith(ticketId))
  expect(await within(dialog).findByText('A similar tool exists.')).toBeInTheDocument()
  expect(within(dialog).getByText(/Policy check 1.7-08 did not pass/)).toBeInTheDocument()
  expect(within(dialog).getByText('Simulated — not AI')).toBeInTheDocument()
  expect(within(dialog).getByText('Related items in this ticket')).toBeInTheDocument()
  expect(within(dialog).getByText(/OVERLAP/)).toBeInTheDocument()
  fireEvent.click(within(dialog).getByText('View supporting facts'))
  expect(within(dialog).getByText('Seats are available.')).toBeInTheDocument()
})

it('requests a group assessment, exposes analysisId, and submits feedback for its fact', async () => {
  const onAnalysisIdChange = vi.fn()
  mount(<SpendDecisionAnalysis id='group-request' employeeId='employee-1' onAnalysisIdChange={onAnalysisIdChange} />)
  expect(reads).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Run assessment' }))
  await waitFor(() => expect(reads).toHaveBeenCalledExactlyOnceWith('group-request', 'employee-1'))
  await waitFor(() => expect(onAnalysisIdChange).toHaveBeenCalledWith('analysis-001'))

  fireEvent.click(screen.getByRole('button', { name: 'Helpful' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Feedback note (optional)' }), {
    target: { value: '  Clear summary  ' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }))
  await waitFor(() =>
    expect(feedbackCalls).toHaveBeenCalledExactlyOnceWith('group-request', 'employee-1', {
      factCode: 'STOCK_FREE',
      verdict: 'USEFUL',
      note: 'Clear summary'
    })
  )
  expect(await screen.findByText('Feedback recorded.')).toBeInTheDocument()
})
