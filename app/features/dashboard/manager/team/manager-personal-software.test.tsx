import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { employeeId, planId, requestId, pageResponse } from '../../../../../test/fixtures/employee-api'
import { managerProfile } from '../../../../../test/fixtures/manager-api'
import { ManagerScreen } from '../manager-screen'

const read = vi.fn()
const server = setupServer(
  http.get('*/api/v1/me', () =>
    HttpResponse.json({ success: true, data: { ...managerProfile, managerScope: null, upcomingUnits: [] } })
  ),
  http.get('*/api/v1/me/department-transfer', () => HttpResponse.json({ success: true, data: null })),
  http.get('*/api/v1/me/departure-notice', () => HttpResponse.json({ success: true, data: null })),
  http.get('*/api/v1/me/software-rights', ({ request }) => {
    const params = new URL(request.url).searchParams
    read({ view: params.get('view'), page: params.get('page') })
    return HttpResponse.json(
      pageResponse(
        [
          {
            assignmentId: requestId,
            application: { id: employeeId, name: 'Design app', logoUrl: null },
            plan: { id: planId, name: 'Standard' },
            status: params.get('view') === 'ended' ? 'ENDED' : 'REVOKING',
            effectiveFrom: '2026-11-01',
            validUntil: null
          }
        ],
        Number(params.get('page')),
        2
      )
    )
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  read.mockReset()
})
beforeEach(async () => {
  await setAppLanguage('en', false)
})
function CurrentLocation() {
  const location = useLocation()
  return <output data-testid='location'>{location.search}</output>
}
function mount(toolsView = 'mine', onSelectTab = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/dashboard/manager?tab=team-software&toolsView=${toolsView}&planId=${planId}`]}>
        <ManagerScreen tab='team-software' onSelectTab={onSelectTab} />
        <CurrentLocation />
      </MemoryRouter>
    </QueryClientProvider>
  )
}
it('does not show the removed proposal tab', async () => {
  mount()
  await screen.findAllByText('Being revoked')
  expect(screen.queryByRole('button', { name: 'Propose new software' })).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Propose new software' })).not.toBeInTheDocument()
})

it('redirects the old proposal link to personal software', async () => {
  mount('proposal')
  await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('toolsView=mine'))
  expect(await screen.findAllByText('Being revoked')).not.toHaveLength(0)
  expect(screen.queryByRole('heading', { name: 'Propose new software' })).not.toBeInTheDocument()
})
it('opens personal rights without department scope or calls to department endpoints', async () => {
  mount()
  expect(await screen.findAllByText('Being revoked')).not.toHaveLength(0)
  expect(screen.getAllByText('Plan referenced by the notification').length).toBeGreaterThan(0)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(read).toHaveBeenCalledWith({ view: 'current', page: '1' })
})
it('pages on the server and resets the page when switching to ended rights', async () => {
  mount()
  await screen.findAllByText('Being revoked')
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  await waitFor(() => expect(read).toHaveBeenCalledWith({ view: 'current', page: '2' }))
  fireEvent.click(screen.getByRole('button', { name: 'Ended rights' }))
  await waitFor(() => expect(read).toHaveBeenCalledWith({ view: 'ended', page: '1' }))
  expect(await screen.findAllByText('Ended')).not.toHaveLength(0)
})
it('shows a retry state instead of personal rights after a failed read', async () => {
  server.use(http.get('*/api/v1/me/software-rights', () => HttpResponse.json({}, { status: 503 })))
  mount()
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled()
  expect(screen.queryByText('Design app')).not.toBeInTheDocument()
})
