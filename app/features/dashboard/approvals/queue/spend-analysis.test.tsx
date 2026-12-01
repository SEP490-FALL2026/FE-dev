import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { SpendAnalysisQueue } from './components/spend-analysis-queue'
import { SpendDecisionAnalysis } from './components/spend-decision-analysis'

const ticketId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const reads = vi.fn()
const item = {
  requestId: 'request-a',
  stepId: 'step-a',
  plan: { applicationName: 'Figma' },
  requester: { fullName: 'Linh' },
  beneficiary: { employeeId: 'employee' },
  ticketRef: { id: ticketId, position: 1, itemCount: 2 }
}
const analysis = {
  level: 'CONSIDER',
  modelStatus: 'DONE',
  simulated: true,
  policyChecks: [{ questionCode: '1.7-08', result: 'FAIL', factCode: 'SAME_GROUP_HELD', requestId: 'request-b' }],
  facts: [{ code: 'STOCK_FREE', label: 'Seats are available.', requestId: 'request-b' }],
  provisional: false,
  findings: [{ code: 'DUP_HELD', sentence: 'A similar tool exists.', requestId: 'request-b' }],
  questions: []
}
const server = setupServer(
  http.get('*/api/v1/spend-approvals', ({ request }) => {
    const page = Number(new URL(request.url).searchParams.get('page'))
    const items =
      page === 1
        ? [item]
        : [
            {
              ...item,
              requestId: 'request-b',
              stepId: 'step-b',
              plan: { applicationName: 'Notion' },
              ticketRef: { id: ticketId, position: 2, itemCount: 2 }
            }
          ]
    return HttpResponse.json({
      success: true,
      data: { items, pagination: { page, pageSize: 100, totalPages: 2, totalItems: 2 } }
    })
  }),
  http.get('*/api/v1/request-tickets/:id/decision-analysis', ({ params }) => {
    reads(params.id)
    return HttpResponse.json({ success: true, data: { analysis } })
  }),
  http.get('*/api/v1/access-requests/:id/decision-analysis', ({ request, params }) => {
    reads(params.id, new URL(request.url).searchParams.get('employeeId'))
    return HttpResponse.json({ success: true, data: { analysis: { ...analysis, findings: [] } } })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  reads.mockReset()
  await setAppLanguage('en', false)
})
function mount(child: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {child}
    </QueryClientProvider>
  )
}

it('groups ticket items across pages and only reads the ticket analysis when requested', async () => {
  mount(<SpendAnalysisQueue />)
  fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
  const dialog = screen.getByRole('dialog')
  expect(await within(dialog).findByText('Figma, Notion')).toBeInTheDocument()
  expect(within(dialog).getAllByRole('button', { name: 'Run assessment' })).toHaveLength(1)
  expect(reads).not.toHaveBeenCalled()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Run assessment' }))
  await waitFor(() => expect(reads).toHaveBeenCalledExactlyOnceWith(ticketId))
  expect(await within(dialog).findByText('A similar tool exists.')).toBeInTheDocument()
  expect(within(dialog).getAllByText('Notion:').length).toBeGreaterThan(0)
  expect(within(dialog).getByText(/Policy check 1.7-08 did not pass/)).toBeInTheDocument()
  expect(within(dialog).getByText('Simulated — not AI')).toBeInTheDocument()
  fireEvent.click(within(dialog).getByText('View supporting facts'))
  expect(within(dialog).getByText('Seats are available.')).toBeInTheDocument()
})

it('requests a group assessment for the selected employee only after clicking', async () => {
  mount(<SpendDecisionAnalysis id='group-request' employeeId='employee-1' />)
  expect(reads).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Run assessment' }))
  await waitFor(() => expect(reads).toHaveBeenCalledExactlyOnceWith('group-request', 'employee-1'))
})
