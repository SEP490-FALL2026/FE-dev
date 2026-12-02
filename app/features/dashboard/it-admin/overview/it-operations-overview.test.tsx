import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItOperationsOverview } from './components/it-operations-overview'

vi.mock('./components/it-usage-chart', () => ({
  ItUsageChart: () => <div data-testid='it-usage-chart' />
}))

const counted = (count: number) => ({ state: 'COUNTED', count, sourceOperationId: null, reason: null })
const atSource = () => ({ state: 'AT_SOURCE', count: null, sourceOperationId: 'list', reason: null })

const server = setupServer(
  http.get('*/api/v1/dashboards/it-admin', () =>
    HttpResponse.json({
      success: true,
      data: {
        asOf: '2026-12-02',
        scope: { departmentIds: ['dept-1'] },
        calendar: { from: '2026-12-02', to: '2026-12-16' },
        sections: {
          departures: {
            handingOver: counted(1),
            blockedAwaitingRevocations: counted(0),
            revoking: counted(0),
            itHandoverPending: counted(0)
          },
          transfers: {
            inGrace: counted(2),
            graceEndingSoon: counted(1),
            revoking: counted(1),
            revocationFailed: counted(3)
          },
          seatsReturned: { open: counted(0) },
          plansBelowVendorAdminMinimum: counted(2),
          workspacesBelowVendorAdminMinimum: counted(4),
          grantTasks: counted(5),
          revocationTasks: counted(1),
          discrepancies: counted(0),
          cancellationDeadlines: atSource(),
          licenseKeys: counted(12),
          termsToReview: counted(0),
          offboardingHandovers: counted(1),
          unconfirmedDevices: counted(0),
          saasIssues: counted(2),
          missingInvoicePeriods: counted(6),
          outOfProcessRevocationsDue: counted(7),
          ghostSeats: counted(0),
          deviceReturnTasksOpen: counted(8),
          deviceReturnTasksOverdue: counted(9)
        }
      }
    })
  ),
  http.get('*/api/v1/department-it-substitutes', () =>
    HttpResponse.json({
      success: true,
      data: {
        items: [
          {
            id: 'sub-1',
            department: { id: 'dept-1', name: 'Engineering' },
            substitute: { id: 'emp-2', fullName: 'Minh Tran', usable: true },
            replaced: { id: 'emp-1', fullName: 'Lan Pham' },
            reason: 'Annual leave coverage',
            appointedAt: '2026-11-20T09:00:00Z',
            endedAt: null,
            endCause: null
          }
        ],
        pagination: { page: 1, pageSize: 10, totalItems: 1, totalPages: 1 }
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

it('renders IT Admin dashboard KPIs, calendar, navigation triggers and read-only substitute assignments', async () => {
  const onSelectTab = vi.fn()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ItOperationsOverview onSelectTab={onSelectTab} />
    </QueryClientProvider>
  )

  expect(await screen.findByText('Open device return tasks')).toBeInTheDocument()
  expect(screen.getByText('Overdue device returns')).toBeInTheDocument()
  expect(screen.getByText('Failed transfer revocations')).toBeInTheDocument()
  expect(screen.getByText('Workspaces below admin minimum')).toBeInTheDocument()
  expect(screen.getByText('Plans below admin minimum')).toBeInTheDocument()
  expect(screen.getByText('Periods missing invoices')).toBeInTheDocument()
  expect(screen.getByText('Out-of-process revocations due')).toBeInTheDocument()
  expect(screen.getByText('Upcoming 10-working-day schedule')).toBeInTheDocument()
  expect(screen.getByTestId('it-usage-chart')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: /Workspaces below admin minimum/i }))
  expect(onSelectTab).toHaveBeenCalledWith('workspaces', { flag: 'ADMINS_BELOW_MINIMUM' })

  await waitFor(() => expect(screen.getByText('Engineering')).toBeInTheDocument())
  expect(screen.getByText(/Minh Tran/)).toBeInTheDocument()
  expect(screen.getByText(/Annual leave coverage/)).toBeInTheDocument()
})
