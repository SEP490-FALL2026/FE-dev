import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { needItem } from '../../../../../test/fixtures/manager-integration'
import { ManagerAnalysisQueue } from './components/manager-analysis-queue'

const reads = vi.fn()
const server = setupServer(
  http.get('*/api/v1/access-requests/:id/decision-analysis', ({ params }) => {
    reads(params.id)
    return HttpResponse.json({}, { status: 503 })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())

it('opens the list without requesting analyses and loads only the selected request on demand', async () => {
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
  fireEvent.click(screen.getByRole('button', { name: 'View list' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText('First tool')).toBeInTheDocument()
  expect(reads).not.toHaveBeenCalled()
  fireEvent.click(within(dialog).getAllByRole('button', { name: 'Run assessment' })[1])
  await waitFor(() => expect(reads).toHaveBeenCalledExactlyOnceWith('second-request'))
  expect(await within(dialog).findByRole('button', { name: 'Retry' })).toBeEnabled()
})

it('shows a concise result without navigation or feedback controls', async () => {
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
            findings: [{ sentence: 'An equivalent tool exists.' }],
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
  fireEvent.click(screen.getByRole('button', { name: 'View list' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).queryByRole('button', { name: 'View request' })).not.toBeInTheDocument()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Run assessment' }))
  expect(await within(dialog).findByText('An equivalent tool exists.')).toBeInTheDocument()
  expect(within(dialog).queryByText('Run to load the assessment for this request.')).not.toBeInTheDocument()
  expect(within(dialog).queryByRole('button', { name: 'Useful' })).not.toBeInTheDocument()
  expect(within(dialog).queryByRole('button', { name: 'Wrong' })).not.toBeInTheDocument()
  expect(within(dialog).getByText('Model assistance is off; rule checks remain available.')).toBeInTheDocument()
})
