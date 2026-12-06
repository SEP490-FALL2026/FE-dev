import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { employeeProfile } from '../../../../../test/fixtures/employee-api'
import { ItProvisioningView } from './views/it-provisioning-view'

const requests: string[] = []
const server = setupServer(
  http.get('*/api/v1/me', () => HttpResponse.json({ data: { ...employeeProfile, roles: ['IT_ADMIN'] } })),
  http.get('*/api/v1/provisioning-tasks', ({ request }) => {
    requests.push(request.url)
    return HttpResponse.json({
      data: {
        items: [
          {
            id: 'task',
            kind: 'GRANT',
            status: 'IN_PROGRESS',
            elapsedSeconds: 10,
            plan: { applicationName: 'Figma', planName: 'Professional' },
            beneficiary: { fullName: 'Alex', workEmail: null },
            dueOn: '2026-12-01'
          }
        ],
        pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }
      }
    })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  server.resetHandlers()
  requests.length = 0
})
afterAll(() => server.close())

it('shows grant deadlines and sends the overdue task filter to the backend', async () => {
  await setAppLanguage('en', false)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ItProvisioningView initialQueue='tasks' />
      </MemoryRouter>
    </QueryClientProvider>
  )
  expect(await screen.findByText(/01-12-2026|01\/12\/2026|Dec 1, 2026|2026-12-01/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Overdue tasks only' }))
  await waitFor(() => expect(requests.some((url) => new URL(url).searchParams.get('overdue') === 'true')).toBe(true))
})
