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
  expect(await within(dialog).findByText('First tool')).toBeInTheDocument()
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
  const firstRow = (await within(dialog).findByText('First tool')).closest('li')!
  fireEvent.click(within(firstRow).getByRole('button', { name: 'Run assessment' }))
  expect(await within(dialog).findByText('An equivalent tool exists.')).toBeInTheDocument()
  expect(within(dialog).queryByText('Run to load the assessment for this request.')).not.toBeInTheDocument()
  fireEvent.click(within(dialog).getByText('Give feedback'))
  expect(within(dialog).getByRole('button', { name: 'Useful' })).toBeEnabled()
  expect(within(dialog).getByRole('button', { name: 'Wrong' })).toBeEnabled()
  expect(within(dialog).getByText('Model assistance is off; rule checks remain available.')).toBeInTheDocument()
})

it('shows an assessed request even when it is absent from the current manual queue page', async () => {
  server.use(
    http.get('*/api/v1/decision-analyses', () =>
      HttpResponse.json({
        data: {
          items: [
            {
              requestId: 'another-page-request',
              employeeId: null,
              ticketRef: null,
              stepKind: 'NEED',
              level: 'ASK_MORE',
              provisional: false,
              mainFinding: { code: 'REASON_SHORT', label: 'Reason needs more detail' },
              policyPassed: { passed: 0, total: 0 }
            }
          ],
          pagination: { totalPages: 1 },
          truncated: false
        }
      })
    )
  )
  await setAppLanguage('en', false)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ManagerAnalysisQueue requests={[needItem]} />
    </QueryClientProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
  expect(await screen.findByText('Reason needs more detail')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Run assessment' }))
  await waitFor(() => expect(reads).toHaveBeenCalledWith('another-page-request'))
})

it('uses a readable fallback for an assessed row without matching request metadata', async () => {
  const requestId = 'e8308b33-197c-4730-9a26-642fef8bfb46'
  const employeeId = '6a33e6bd-5c90-4073-936c-b4e479c5707a'
  server.use(
    http.get('*/api/v1/decision-analyses', () =>
      HttpResponse.json({
        data: {
          items: [
            {
              requestId,
              employeeId,
              ticketRef: null,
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
    )
  )
  await setAppLanguage('en', false)
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ManagerAnalysisQueue requests={[]} />
    </QueryClientProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
  expect(await screen.findByText('Request awaiting review')).toBeVisible()
  expect(screen.queryByText(new RegExp(`${requestId}|${employeeId}`))).not.toBeInTheDocument()
})

it('shows only matching assessed rows after filtering by level', async () => {
  server.use(
    http.get('*/api/v1/decision-analyses', ({ request }) => {
      const filtered = new URL(request.url).searchParams.has('level')
      return HttpResponse.json({
        data: {
          items: filtered
            ? []
            : [
                {
                  requestId: needItem.requestId,
                  employeeId: null,
                  ticketRef: null,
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
    })
  )
  await setAppLanguage('en', false)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ManagerAnalysisQueue requests={[{ ...needItem, softwareName: 'Unmatched tool', plan: null }]} />
    </QueryClientProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
  expect(await screen.findByText('Unmatched tool')).toBeVisible()
  fireEvent.change(screen.getByRole('combobox', { name: 'Assessment level' }), { target: { value: 'ASK_MORE' } })
  await waitFor(() => expect(screen.queryByText('Unmatched tool')).not.toBeInTheDocument())
  expect(screen.queryByRole('button', { name: 'Run assessment' })).not.toBeInTheDocument()
})

it('offers a retry after the assessment list fails', async () => {
  let available = false
  server.use(
    http.get('*/api/v1/decision-analyses', () => {
      if (!available) return HttpResponse.json({}, { status: 503 })
      return HttpResponse.json({ data: { items: [], pagination: { totalPages: 0 }, truncated: false } })
    })
  )
  await setAppLanguage('en', false)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ManagerAnalysisQueue requests={[needItem]} />
    </QueryClientProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
  expect(await screen.findByRole('alert')).toBeVisible()
  available = true
  fireEvent.click(screen.getByRole('button', { name: /retry|reload/i }))
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
})

it('opens the ticket from an assessed NEED row, shows its score, and excludes SPEND rows', async () => {
  const openTicket = vi.fn()
  server.use(
    http.get('*/api/v1/decision-analyses', () =>
      HttpResponse.json({
        data: {
          items: [
            {
              requestId: 'ticket-item',
              employeeId: null,
              ticketRef: 'ticket-uuid',
              stepKind: 'NEED',
              level: 'CONSIDER',
              provisional: false,
              mainFinding: null,
              policyPassed: { passed: 1, total: 2 }
            },
            {
              requestId: 'spend-item',
              employeeId: null,
              ticketRef: null,
              stepKind: 'SPEND',
              level: 'ASK_MORE',
              provisional: false,
              mainFinding: { code: 'TEST', label: 'Spend row must not appear' },
              policyPassed: { passed: 0, total: 0 }
            }
          ],
          pagination: { totalPages: 1 },
          truncated: false
        }
      })
    )
  )
  await setAppLanguage('en', false)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ManagerAnalysisQueue requests={[]} onOpenTicket={openTicket} />
    </QueryClientProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
  expect(await screen.findByText('1/2 policy checks passed')).toBeVisible()
  expect(screen.queryByText('Spend row must not appear')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'View request' }))
  expect(openTicket).toHaveBeenCalledExactlyOnceWith('ticket-uuid')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
