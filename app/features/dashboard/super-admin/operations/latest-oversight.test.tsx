import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { SuperAdminOperationsView } from './views/super-admin-operations-view'

const taskId = '11111111-1111-4111-8111-111111111111'
const sourceId = '22222222-2222-4222-8222-222222222222'
const page = (items: unknown[], pageNumber = 1) =>
  HttpResponse.json({
    success: true,
    data: {
      items,
      pagination: { page: pageNumber, pageSize: 20, totalItems: 21, totalPages: 2 }
    }
  })
const server = setupServer(
  http.get('*/api/v1/step-congestion', () => page([])),
  http.get('*/api/v1/controlled-waits', () => page([])),
  http.get('*/api/v1/applications', () =>
    page([
      {
        id: sourceId,
        name: 'Example app',
        kind: 'SAAS',
        vendor: null,
        dataSensitivity: null,
        logoUrl: null,
        isCommunicationService: false,
        responsibleItAdmin: null,
        needsResponsible: true,
        usageCollectionDefault: null,
        functionalGroup: { id: taskId, name: 'Other' },
        status: 'ACTIVE',
        updatedAt: '2026-12-01T00:00:00Z'
      }
    ])
  )
)
const clients: QueryClient[] = []
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
beforeEach(async () => {
  await setAppLanguage('en', false)
})
afterEach(() => {
  server.resetHandlers()
  clients.splice(0).forEach((client) => client.clear())
})
function mount(url: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  clients.push(client)
  return render(
    <MemoryRouter initialEntries={[url]}>
      <QueryClientProvider client={client}>
        <SuperAdminOperationsView />
      </QueryClientProvider>
    </MemoryRouter>
  )
}

it.each(['responsibilities', 'saasIssues', 'invoiceTasks', 'vendorDiscrepancies', 'outOfProcess', 'kpi2', 'deadlines'])(
  'falls back to workflow for removed view %s without displaying removed tabs',
  async (view) => {
    mount(`/?view=${view}`)
    expect(await screen.findByRole('tab', { name: 'Workflow queues', selected: true })).toBeVisible()
    for (const label of [
      'IT responsibility transfers',
      'Software issues',
      'Invoice submission tasks',
      'Vendor account discrepancies',
      'Cases outside the process',
      'Processing time (KPI-2)',
      'Missed subscription milestones'
    ]) {
      expect(screen.queryByRole('tab', { name: label })).not.toBeInTheDocument()
    }
  }
)
it('restores controlled waits with requester, reason and configuration navigation', async () => {
  server.use(
    http.get('*/api/v1/controlled-waits', () =>
      page([
        {
          requestId: taskId,
          stepId: sourceId,
          stepKind: 'NEED',
          waitingReason: 'NO_DEPARTMENT_HEAD',
          configurationHint: 'ASSIGN_DEPARTMENT_HEAD',
          waitingSince: '2026-12-01T00:00:00Z',
          alertedAt: null,
          requester: { employeeId: sourceId, employeeCode: 'EMP-12', fullName: 'Dana Nguyen' },
          department: { id: sourceId, code: 'ENG', name: 'Engineering' }
        }
      ])
    )
  )
  mount('/')
  expect(await screen.findByText('Dana Nguyen')).toBeInTheDocument()
  expect(screen.getByText('No department head')).toBeInTheDocument()
  const section = screen.getByRole('heading', { name: 'Steps waiting for a valid holder' }).closest('section')!
  expect(within(section).getByRole('link', { name: 'Assign department head' })).toHaveAttribute(
    'href',
    `/?tab=departments&departmentId=${sourceId}`
  )
})
