import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import type { ItAdminDashboardResponseDtoDataSections } from '~/shared/api/generated/model'
import { ItOperationsOverview } from './components/it-operations-overview'

const counted = { state: 'COUNTED', count: 0, sourceOperationId: null, reason: null } as const
const baseSections = {
  departures: {
    upcoming: counted,
    awaitingRevocation: counted,
    revocationOverdue: counted,
    closedThisMonth: counted,
    itHandoverPending: counted,
    mailboxLockPending: counted
  },
  seatsReturned: { thisMonth: counted, reusedThisMonth: counted },
  deviceReturnTasksOpen: counted,
  deviceReturnTasksOverdue: counted,
  transfers: { inGrace: counted, graceEndingSoon: counted, revoking: counted, revocationFailed: counted },
  workspacesBelowVendorAdminMinimum: counted,
  plansBelowVendorAdminMinimum: counted,
  missingInvoicePeriods: counted,
  grantTasks: counted,
  revocationTasks: counted,
  saasIssues: counted,
  discrepancies: counted,
  cancellationDeadlines: counted,
  licenseKeys: counted,
  termsToReview: counted,
  offboardingHandovers: counted,
  unconfirmedDevices: counted,
  outOfProcessRevocationsDue: counted,
  ghostSeats: counted
} satisfies Omit<ItAdminDashboardResponseDtoDataSections, 'invoiceTasksOpen' | 'invoiceTasksOverdue'>
const pagination = { page: 1, pageSize: 10, totalItems: 0, totalPages: 1 }
const server = setupServer(
  http.get('*/api/v1/usage-overview', () => HttpResponse.json({ data: { items: [], pagination } })),
  http.get('*/api/v1/department-it-substitutes', () => HttpResponse.json({ data: { items: [], pagination } }))
)

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => setAppLanguage('en', false))

function renderOverview(
  invoiceSections: Partial<Pick<ItAdminDashboardResponseDtoDataSections, 'invoiceTasksOpen' | 'invoiceTasksOverdue'>>
) {
  server.use(
    http.get('*/api/v1/dashboards/it-admin', () =>
      HttpResponse.json({
        success: true,
        message: 'DASHBOARD.READ',
        messageText: null,
        data: {
          asOf: '2026-12-06',
          scope: { departments: 2 },
          calendar: { from: '2026-12-06', to: '2026-12-18' },
          sections: { ...baseSections, ...invoiceSections }
        }
      })
    )
  )
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  let destination = ''
  render(
    <QueryClientProvider client={queryClient}>
      <ItOperationsOverview
        onSelectTab={(tab, params) => {
          destination = new URLSearchParams({ tab, ...params }).toString()
        }}
      />
    </QueryClientProvider>
  )
  return () => new URLSearchParams(destination)
}

it('shows server invoice task counts and navigates to open or overdue task filters', async () => {
  const destination = renderOverview({
    invoiceTasksOpen: { ...counted, count: 12, sourceOperationId: 'invoiceTaskList' },
    invoiceTasksOverdue: { ...counted, count: 4, sourceOperationId: 'invoiceTaskList' }
  })
  const workload = await screen.findByRole('region', { name: 'Operations at a glance' })
  const open = within(workload).getByRole('button', { name: /^Open invoice tasks/ })
  const overdue = within(workload).getByRole('button', { name: /^Overdue invoice tasks/ })
  expect(within(open).getByText('12')).toBeVisible()
  expect(within(overdue).getByText('4')).toBeVisible()
  fireEvent.click(open)
  expect(Object.fromEntries(destination())).toEqual({ tab: 'purchase-invoices', view: 'tasks', taskState: 'OPEN' })
  fireEvent.click(overdue)
  expect(Object.fromEntries(destination())).toEqual({
    tab: 'purchase-invoices',
    view: 'tasks',
    taskState: 'OPEN',
    taskOverdue: 'true'
  })
})

it('shows unavailable task counts without substituting zero', async () => {
  renderOverview({
    invoiceTasksOpen: { state: 'NOT_AVAILABLE', count: null, sourceOperationId: null, reason: null },
    invoiceTasksOverdue: { state: 'AT_SOURCE', count: null, sourceOperationId: 'invoiceTaskList', reason: null }
  })
  const workload = await screen.findByRole('region', { name: 'Operations at a glance' })
  const open = within(workload).getByRole('button', { name: /^Open invoice tasks/ })
  const overdue = within(workload).getByRole('button', { name: /^Overdue invoice tasks/ })
  expect(within(open).getByText('Not available')).toBeVisible()
  expect(within(overdue).getByText('View at source')).toBeVisible()
})

it('keeps invoice task counts unavailable when an older dashboard response omits them', async () => {
  renderOverview({})
  const workload = await screen.findByRole('region', { name: 'Operations at a glance' })
  const open = within(workload).getByRole('button', { name: /^Open invoice tasks/ })
  const overdue = within(workload).getByRole('button', { name: /^Overdue invoice tasks/ })
  expect(within(open).getByText('Not available')).toBeVisible()
  expect(within(overdue).getByText('Not available')).toBeVisible()
})
it('does not show the schedule or substitute assignments on the overview', async () => {
  renderOverview({})
  await screen.findByRole('region', { name: 'Operations at a glance' })
  expect(screen.queryByText('Upcoming 10-working-day schedule')).not.toBeInTheDocument()
  expect(screen.queryByText('IT Admin substitute assignments')).not.toBeInTheDocument()
})
