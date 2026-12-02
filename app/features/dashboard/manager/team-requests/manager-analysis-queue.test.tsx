import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { needItem } from '../../../../../test/fixtures/manager-integration'
import { ManagerAnalysisQueue } from './components/manager-analysis-queue'

const reads = vi.fn()
const server = setupServer(
  http.get('*/api/v1/decision-analyses', () =>
    HttpResponse.json({
      data: {
        items: [needItem.requestId, 'second-request'].map((requestId) => ({
          requestId,
          employeeId: null,
          stepKind: 'NEED',
          level: 'CONSIDER',
          provisional: false,
          mainFinding: null,
          policyPassed: { passed: 0, total: 0 }
        })),
        pagination: { totalPages: 1 },
        truncated: false
      }
    })
  ),
  http.get('*/api/v1/access-requests/:id/decision-analysis', ({ params }) => {
    reads(params.id)
    return HttpResponse.json({}, { status: 503 })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())

it('requests the selected level and page and warns when the list is truncated', async () => {
  const requests = vi.fn()
  server.use(
    http.get('*/api/v1/decision-analyses', ({ request }) => {
      const params = new URL(request.url).searchParams
      requests({ page: params.get('page'), level: params.get('level') })
      return HttpResponse.json({ data: { items: [], pagination: { totalPages: 2 }, truncated: params.has('level') } })
    })
  )
  await setAppLanguage('en', false)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ManagerAnalysisQueue requests={[needItem]} />
    </QueryClientProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
  await screen.findByRole('button', { name: 'Next' })
  fireEvent.change(screen.getByRole('combobox', { name: 'Assessment level' }), { target: { value: 'ASK_MORE' } })
  await waitFor(() => expect(requests).toHaveBeenCalledWith({ page: '1', level: 'ASK_MORE' }))
  expect(await screen.findByText(/results are limited/i)).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  await waitFor(() => expect(requests).toHaveBeenCalledWith({ page: '2', level: 'ASK_MORE' }))
})

it('loads the assessment list and opens only the selected request on demand', async () => {
  await setAppLanguage('en', false)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ManagerAnalysisQueue
        requests={[
          { ...needItem, softwareName: 'First tool', plan: null },
          { ...needItem, requestId: 'second-request', stepId: 'second-step', softwareName: 'Second tool', plan: null }
        ]}
      />
    </QueryClientProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText('First tool')).toBeInTheDocument()
  expect(reads).not.toHaveBeenCalled()
  fireEvent.click((await within(dialog).findAllByRole('button', { name: 'Run assessment' }))[1])
  await waitFor(() => expect(reads).toHaveBeenCalledExactlyOnceWith('second-request'))
  expect(await within(dialog).findByRole('button', { name: 'Retry' })).toBeEnabled()
})

it('shows rule findings and feedback controls when model assistance is off', async () => {
  await setAppLanguage('en', false)
  server.use(
    http.get('*/api/v1/access-requests/:id/decision-analysis', () =>
      HttpResponse.json({
        success: true,
        data: {
          analysis: {
            level: 'CONSIDER',
            modelStatus: 'OFF',
            simulated: false,
            policyPassed: { passed: 0, total: 0 },
            findings: [{ code: 'DUP_HELD', sentence: 'An equivalent tool exists.', aiReading: null }],
            policyChecks: [],
            facts: [],
            questions: []
          }
        }
      })
    )
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ManagerAnalysisQueue requests={[{ ...needItem, softwareName: 'First tool', plan: null }]} />
    </QueryClientProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).queryByRole('button', { name: 'View request' })).not.toBeInTheDocument()
  fireEvent.click(await within(dialog).findByRole('button', { name: 'Run assessment' }))
  expect(await within(dialog).findByText('An equivalent tool exists.')).toBeInTheDocument()
  expect(within(dialog).queryByText('Run to load the assessment for this request.')).not.toBeInTheDocument()
  fireEvent.click(within(dialog).getByText('Give feedback'))
  expect(within(dialog).getByRole('button', { name: 'Useful' })).toBeEnabled()
  expect(within(dialog).getByRole('button', { name: 'Wrong' })).toBeEnabled()
  expect(within(dialog).getByText('Model assistance is off; rule checks remain available.')).toBeInTheDocument()
})
