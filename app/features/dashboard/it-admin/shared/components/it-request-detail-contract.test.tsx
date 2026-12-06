import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { accessRequest, employeeProfile, requestId } from '../../../../../../test/fixtures/employee-api'
import { ItRequestDetail } from './it-request-detail'

// #152: IT cannot see reserve draw figures, but must understand its own request's blocked reason.
const server = setupServer(
  http.get('*/api/v1/me', () => HttpResponse.json({ data: { ...employeeProfile, roles: ['IT_ADMIN'] } })),
  http.get('*/api/v1/access-requests/:id', () =>
    HttpResponse.json({
      data: {
        request: {
          ...accessRequest,
          state: 'AWAITING_REQUESTER_REVISION',
          spend: {
            ...accessRequest.spend,
            stage: 'BLOCKED',
            blockedReasons: ['RESERVE_DRAW_OVER_CAP'],
            overBy: null,
            reserveDraw: null,
            reserveDrawCap: null,
            refusalReason: null
          }
        }
      }
    })
  ),
  http.get('*/api/v1/evidence-files', () =>
    HttpResponse.json({
      data: {
        items: [],
        pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 }
      }
    })
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => setAppLanguage('en', false))

it('explains the reserve cap refusal in the IT request detail without exposing restricted figures', async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ItRequestDetail id={requestId} personal onBack={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  expect(await screen.findByText('The reserve draw exceeds 20% of the department reserve')).toBeVisible()
  expect(screen.getByText('Blocked')).toBeVisible()
  expect(screen.queryByRole('region', { name: 'Evidence files' })).not.toBeInTheDocument()
})
