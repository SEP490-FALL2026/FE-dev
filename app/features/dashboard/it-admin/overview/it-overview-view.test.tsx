import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItOverviewView } from './views/it-overview-view'

const counted = (count: number) => ({ state: 'COUNTED', count, sourceOperationId: null, reason: null })
const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

it('loads the IT Admin dashboard metrics alongside the usage chart', async () => {
  await setAppLanguage('en', false)
  const dashboardRequest = vi.fn(() =>
    HttpResponse.json({
      success: true,
      data: {
        asOf: '2026-12-02',
        scope: { departmentIds: ['dept-1'] },
        calendar: { from: '2026-12-02', to: '2026-12-16' },
        sections: {
          departures: {
            handingOver: counted(0),
            blockedAwaitingRevocations: counted(0),
            revoking: counted(0),
            itHandoverPending: counted(0)
          },
          transfers: {
            inGrace: counted(0),
            graceEndingSoon: counted(0),
            revoking: counted(0),
            revocationFailed: counted(1)
          },
          seatsReturned: { open: counted(0) },
          plansBelowVendorAdminMinimum: counted(0),
          workspacesBelowVendorAdminMinimum: counted(2),
          grantTasks: counted(3),
          revocationTasks: counted(0),
          discrepancies: counted(0),
          cancellationDeadlines: counted(0),
          licenseKeys: counted(0),
          termsToReview: counted(0),
          offboardingHandovers: counted(0),
          unconfirmedDevices: counted(0),
          saasIssues: counted(0),
          missingInvoicePeriods: counted(1),
          outOfProcessRevocationsDue: counted(0),
          ghostSeats: counted(0),
          deviceReturnTasksOpen: counted(2),
          deviceReturnTasksOverdue: counted(1)
        }
      }
    })
  )
  const usageRequest = vi.fn(() =>
    HttpResponse.json({
      success: true,
      data: { items: [], pagination: { page: 1, pageSize: 100, totalItems: 0, totalPages: 0 } }
    })
  )
  server.use(
    http.get('*/api/v1/dashboards/it-admin', dashboardRequest),
    http.get('*/api/v1/usage-overview', usageRequest),
    http.get('*/api/v1/department-it-substitutes', () =>
      HttpResponse.json({
        success: true,
        data: { items: [], pagination: { page: 1, pageSize: 10, totalItems: 0, totalPages: 0 } }
      })
    )
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ItOverviewView />
    </QueryClientProvider>
  )
  await waitFor(() => expect(usageRequest).toHaveBeenCalledOnce())
  await waitFor(() => expect(dashboardRequest).toHaveBeenCalledOnce())
  expect(screen.getByRole('heading', { name: 'Usage over time' })).toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: 'Operations at a glance' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Pending grants/ })).toBeInTheDocument()
})
