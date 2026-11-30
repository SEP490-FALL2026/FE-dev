import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { pageResponse } from '../../../../../test/fixtures/employee-api'
import { EmployeeTicketHistory } from './components/employee-ticket-history'

const items = [
  { id: 'one', name: 'Alpha' },
  { id: 'two', name: 'Beta' }
]
const event = (id: string, kind: string, occurredAt: string, reason: string | null = null) => ({
  id,
  kind,
  occurredAt,
  reason,
  actor: { employeeId: 'actor', employeeCode: 'E1', fullName: 'Reviewer' },
  actorKind: 'USER',
  actorRole: 'MANAGER',
  line: null
})
const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => setAppLanguage('en', false))
function mount() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EmployeeTicketHistory items={items} />
    </QueryClientProvider>
  )
}
it('combines shared events and retains distinct events with their affected software', async () => {
  server.use(
    http.get('*/api/v1/access-requests/:id/events', ({ params }) => {
      const events =
        params.id === 'one'
          ? [
              event('one-submitted', 'SUBMITTED', '2026-11-30T09:00:01Z'),
              event('one-rejected', 'NEED_REJECTED', '2026-11-30T09:05:01Z', 'Not needed')
            ]
          : [
              event('two-submitted', 'SUBMITTED', '2026-11-30T09:00:05Z'),
              event('two-approved', 'NEED_APPROVED', '2026-11-30T09:05:02Z')
            ]
      return HttpResponse.json(pageResponse(events))
    })
  )
  mount()
  expect(await screen.findByText('Request submitted')).toBeInTheDocument()
  expect(screen.getAllByText('Request submitted')).toHaveLength(1)
  const rejected = screen.getByText('Need rejected').closest('li')!
  expect(within(rejected).getByText('Alpha')).toBeInTheDocument()
  expect(within(rejected).getByText('Not needed')).toBeInTheDocument()
  expect(within(screen.getByText('Need approved').closest('li')!).getByText('Beta')).toBeInTheDocument()
})
it('shows a retry state instead of presenting incomplete history', async () => {
  server.use(
    http.get('*/api/v1/access-requests/:id/events', ({ params }) =>
      params.id === 'two'
        ? HttpResponse.json({ error: { code: 'TEMPORARY' } }, { status: 503 })
        : HttpResponse.json(pageResponse([event('submitted', 'SUBMITTED', '2026-11-30T09:00:01Z')]))
    )
  )
  mount()
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(screen.queryByText('Request submitted')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
})

it('reads later pages and does not collapse repeated events from the same request', async () => {
  server.use(
    http.get('*/api/v1/access-requests/:id/events', ({ params, request }) => {
      const page = Number(new URL(request.url).searchParams.get('page'))
      if (params.id === 'two') return HttpResponse.json(pageResponse([]))
      return HttpResponse.json(
        pageResponse([event(`event-${page}`, 'RESUBMITTED', `2026-11-30T09:00:0${page}Z`)], page, 2)
      )
    })
  )
  mount()
  expect(await screen.findAllByText('Request resubmitted')).toHaveLength(2)
})
