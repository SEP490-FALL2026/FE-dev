import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItProvisioningView } from './views/it-provisioning-view'

const ticketId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const server = setupServer(
  http.get('*/api/v1/me', () =>
    HttpResponse.json({ data: { appUserId: 'user', employee: { id: 'it' }, roles: ['IT_ADMIN'] } })
  ),
  http.get('*/api/v1/provisioning-tasks/:id', ({ params }) =>
    HttpResponse.json({
      data: {
        task: {
          id: params.id,
          requestId: params.id,
          kind: 'GRANT',
          status: 'IN_PROGRESS',
          claimedBy: 'it',
          channel: 'MANUAL',
          actingItAdmins: [{ id: 'it' }],
          plan: { applicationName: 'Design', planName: 'Team', provisioningType: 'K2' },
          beneficiary: { fullName: 'Person', workEmail: 'person@example.test' },
          steps: [],
          availableDecisions: []
        }
      }
    })
  ),
  http.get('*/api/v1/provisioning-tasks/:id/evidence-files', () => HttpResponse.json({ data: { items: [] } })),
  http.get('*/api/v1/access-requests/:id', ({ params }) =>
    HttpResponse.json({
      data: {
        request: {
          id: params.id,
          ticketRef: params.id === 'one' ? { id: ticketId, position: 2, itemCount: 3 } : null,
          latestReply:
            params.id === 'one'
              ? {
                  note: 'Clarified the requested license',
                  createdAt: '2026-12-01T00:00:00Z',
                  author: { name: 'Requester' }
                }
              : null
        }
      }
    })
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
})
it('loads ticket and reply context for an in-progress grant and drops it when the request changes', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const content = (id: string) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ItProvisioningView key={id} initialTaskId={id} initialQueue='tasks' />
      </MemoryRouter>
    </QueryClientProvider>
  )
  const view = render(content('one'))
  await screen.findByText('Clarified the requested license')
  expect(screen.getByRole('button', { name: /2.*3/ })).toBeInTheDocument()
  view.rerender(content('two'))
  await screen.findByText('Design')
  expect(screen.queryByText('Clarified the requested license')).not.toBeInTheDocument()
})
