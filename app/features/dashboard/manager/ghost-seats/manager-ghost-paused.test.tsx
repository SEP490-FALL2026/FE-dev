import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { employeeId, requestId } from '../../../../../test/fixtures/employee-api'
import { managerReadHandlers } from '../../../../../test/fixtures/manager-integration'
import { answerChecklist, checklistBody } from '../../../../../test/fixtures/policy'
import { ManagerGhostSeatDetail } from './views/manager-ghost-seat-detail'

let state: 'AWAITING_DECISION' | 'PAUSED' | 'CLOSED' = 'PAUSED'
const sent = vi.fn()
const server = setupServer(
  http.get('*/api/v1/ghost-seat-recommendations/:id', () =>
    HttpResponse.json({
      success: true,
      data: {
        recommendation: {
          id: requestId,
          state,
          application: { applicationName: 'Design app' },
          plan: { planName: 'Standard' },
          holder: { employeeId, employeeCode: 'NV-01' },
          evidence: {},
          confidence: null,
          potentialSaving: null
        }
      }
    })
  ),
  http.post('*/api/v1/ghost-seat-decisions', async ({ request }) => {
    sent(await request.json())
    state = 'PAUSED'
    return HttpResponse.json({ error: { code: 'GHOST_SEAT.PAUSED' } }, { status: 409 })
  }),
  ...managerReadHandlers
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  state = 'PAUSED'
  sent.mockReset()
  await setAppLanguage('en', false)
})
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ManagerGhostSeatDetail id={requestId} onBack={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}
it('explains a paused recommendation and does not offer a decision form', async () => {
  mount()
  expect(await screen.findByText(/paused while the employee/)).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Confirm decision' })).not.toBeInTheDocument()
  expect(sent).not.toHaveBeenCalled()
})
it('reloads a recommendation paused during review and stops a second decision', async () => {
  state = 'AWAITING_DECISION'
  mount()
  await answerChecklist()
  fireEvent.change(screen.getByRole('textbox', { name: 'Reason (required for every decision)' }), {
    target: { value: 'Needed for current project' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }))
  await waitFor(() => expect(sent).toHaveBeenCalledOnce())
  expect(await screen.findByText(/paused while the employee/)).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Confirm decision' })).not.toBeInTheDocument()
})

it('rechecks a paused recommendation and loads the checklist before allowing a resumed decision', async () => {
  server.use(
    http.post('*/api/v1/ghost-seat-decisions', async ({ request }) => {
      sent(await request.json())
      return HttpResponse.json({ success: true, data: { items: [{ recommendationId: requestId, outcome: 'KEPT' }] } })
    })
  )
  mount()
  const refresh = await screen.findByRole('button', { name: 'Refresh recommendation' })
  expect(screen.queryByRole('button', { name: 'Confirm decision' })).not.toBeInTheDocument()
  state = 'AWAITING_DECISION'
  fireEvent.click(refresh)
  await answerChecklist()
  const submit = screen.getByRole('button', { name: 'Confirm decision' })
  expect(submit).toBeDisabled()
  fireEvent.change(screen.getByRole('textbox', { name: 'Reason (required for every decision)' }), {
    target: { value: 'Employee returned and still needs this software' }
  })
  fireEvent.click(submit)
  fireEvent.click(submit)
  await waitFor(() =>
    expect(sent).toHaveBeenCalledExactlyOnceWith({
      items: [{ recommendationId: requestId }],
      choice: 'KEEP',
      reason: 'Employee returned and still needs this software',
      checklist: checklistBody('5.4')
    })
  )
})

it('does not reopen a paused recommendation that was closed by the backend', async () => {
  mount()
  const refresh = await screen.findByRole('button', { name: 'Refresh recommendation' })
  state = 'CLOSED'
  fireEvent.click(refresh)
  expect(await screen.findByText(/no longer awaiting your decision/)).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Confirm decision' })).not.toBeInTheDocument()
  expect(sent).not.toHaveBeenCalled()
})
