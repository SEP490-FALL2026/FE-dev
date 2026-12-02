import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { AxiosError, AxiosHeaders } from 'axios'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { PolicyContentEditor } from './policies/components/policy-content-editor'
import { getAdminError } from './shared/hooks/admin-errors'
import { DashboardMetrics } from './overview/components/dashboard-metrics'
import { SuperAdminOperationsView } from './operations/views/super-admin-operations-view'
import { DepartmentCard } from './departments/components/department-card'
import { TimingSummaryReport } from './operations/components/timing-summary-report'
import type { SuperAdminDashboardResponseDtoDataSections } from '~/shared/api/generated/model/dashboards'
import type { DepartmentPageResponseDtoDataItemsItem } from '~/shared/api/generated/model'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(async () => {
  await setAppLanguage('en', false)
})

function wrap(node: React.ReactNode, initialEntry = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </MemoryRouter>
  )
}

describe('Wave 5 Super Admin features', () => {
  it('locks cross-check items 1.2-08 and 1.7-08 in PolicyContentEditor and maps CROSS_CHECK_TEXT_FIXED', () => {
    const onChange = vi.fn()
    const content = {
      sections: [],
      steps: [
        {
          code: 'STEP_SPEND',
          title: 'Spend step',
          checklist: [
            { code: '1.2-08', text: 'Fixed commitment check', check: 'PERSON' as const },
            { code: '1.7-08', text: 'Fixed invoice check', check: 'PERSON' as const },
            { code: 'REVIEW-1', text: 'Editable review check', check: 'PERSON' as const }
          ]
        }
      ]
    }
    render(<PolicyContentEditor content={content} original={content} onChange={onChange} />)

    const textareas = screen.getAllByRole('textbox')
    // Step title + 3 checklist textareas
    const locked1 = textareas.find((el) => (el as HTMLTextAreaElement).value === 'Fixed commitment check')
    const locked2 = textareas.find((el) => (el as HTMLTextAreaElement).value === 'Fixed invoice check')
    const editable = textareas.find((el) => (el as HTMLTextAreaElement).value === 'Editable review check')
    expect(locked1).toBeDisabled()
    expect(locked2).toBeDisabled()
    expect(editable).toBeEnabled()

    expect(screen.getByRole('button', { name: 'Remove condition 1' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remove condition 2' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remove condition 3' })).toBeEnabled()

    const axiosError = new AxiosError('Conflict', '422', undefined, undefined, {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: new AxiosHeaders(),
      config: { headers: new AxiosHeaders() },
      data: { error: { code: 'POLICY_LIBRARY.CROSS_CHECK_TEXT_FIXED' } }
    })
    expect(getAdminError(axiosError).key).toBe('policyCrossCheckTextFixed')
  })

  it('renders calendar, workspaces/plans below minimum, departures, transfers and seatsReturned on DashboardMetrics', () => {
    const onSelectTab = vi.fn()
    const counted = (count: number, sourceOperationId: string | null = null) => ({
      state: 'COUNTED' as const,
      count,
      sourceOperationId,
      reason: null
    })
    const sections = {
      departmentsWithoutHead: counted(1, 'departmentWarningList'),
      departmentsWithoutItAdmin: counted(0, 'departmentWarningList'),
      personnelNotices: counted(2, 'personnelNoticeList'),
      accountCandidates: counted(3, 'accountCandidatesList'),
      congestion: counted(0, 'stepCongestionList'),
      approverConfiguration: counted(1, 'appUserList'),
      superAdminRole: counted(1, 'superAdminWatchGet'),
      backgroundJobs: { state: 'NOT_AVAILABLE' as const, count: null, sourceOperationId: null, reason: 'NOT_BUILT' },
      workspacesBelowVendorAdminMinimum: counted(4, 'workspaceList'),
      plansBelowVendorAdminMinimum: counted(2, null),
      departures: {
        upcoming: counted(3),
        awaitingRevocation: counted(1),
        revocationOverdue: counted(2),
        closedThisMonth: counted(5),
        itHandoverPending: counted(1),
        mailboxLockPending: counted(1)
      },
      transfers: {
        inGrace: counted(4),
        graceEndingSoon: counted(1),
        revoking: counted(2),
        revocationFailed: counted(3)
      },
      seatsReturned: {
        thisMonth: counted(7),
        reusedThisMonth: counted(5)
      }
    } as unknown as SuperAdminDashboardResponseDtoDataSections

    render(
      <DashboardMetrics
        sections={sections}
        asOf='2026-11-10'
        calendar={{ from: '2026-11-10', to: '2026-11-24' }}
        onSelectTab={onSelectTab}
      />
    )

    expect(screen.getByText(/10-working-day window/)).toBeInTheDocument()
    expect(screen.getByText('Departures')).toBeInTheDocument()
    expect(screen.getByText('Department transfers')).toBeInTheDocument()
    expect(screen.getByText('Revocation failed')).toBeInTheDocument()
    expect(screen.getByText('Shared seats returned')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Review workspaces below vendor admin minimum' }))
    expect(onSelectTab).toHaveBeenCalledWith('operations', { view: 'workspaces', flag: 'ADMINS_BELOW_MINIMUM' })
  })

  it('renders W2-W3 read-only monitoring tabs with flag filtering and waiting/unassigned highlights', async () => {
    const requestedFlags: Array<string | null> = []
    server.use(
      http.get('*/api/v1/workspaces', ({ request }) => {
        requestedFlags.push(new URL(request.url).searchParams.get('flag'))
        return HttpResponse.json({
          success: true,
          data: {
            items: [
              {
                id: 'ws-1',
                vendor: { id: 'v-1', name: 'Figma' },
                name: 'Figma Enterprise',
                adminCount: 1,
                workingAdminCount: 1,
                flags: ['ADMINS_BELOW_MINIMUM'],
                responsibleItAdmin: null,
                subscriptionCount: 2
              }
            ],
            pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }
          }
        })
      }),
      http.get('*/api/v1/device-return-tasks', () =>
        HttpResponse.json({
          success: true,
          data: {
            items: [
              {
                id: 'drt-1',
                device: { id: 'd-1', assetCode: 'LAP-01', hostname: 'MBP-01' },
                employee: { id: 'e-1', employeeCode: 'EMP-1', fullName: 'Alex' },
                offboardingCaseId: 'oc-1',
                department: null,
                actingItAdmins: [],
                waiting: true,
                dueOn: '2026-11-20',
                overdue: false,
                state: 'OPEN',
                handledAt: null
              }
            ],
            pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }
          }
        })
      ),
      http.get('*/api/v1/saas-issues', () =>
        HttpResponse.json({
          success: true,
          data: {
            items: [
              {
                id: 'iss-1',
                code: 'ISS-001',
                state: 'OPEN',
                category: 'ACCESS',
                impact: 'HIGH',
                assignmentId: 'asg-1',
                plan: { planId: 'p-1', planName: 'Pro', applicationName: 'Slack', logoUrl: null },
                title: 'Cannot sign in',
                reporter: { id: 'e-2', employeeCode: 'EMP-2', fullName: 'Dana' },
                department: null,
                assignedItAdmin: null,
                responseDueOn: '2026-11-12',
                overdue: false,
                createdAt: '2026-11-10T00:00:00Z',
                updatedAt: '2026-11-10T00:00:00Z'
              }
            ],
            pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }
          }
        })
      )
    )

    wrap(<SuperAdminOperationsView />, '/?view=workspaces&flag=ADMINS_BELOW_MINIMUM')
    expect(await screen.findByText('Figma Enterprise')).toBeInTheDocument()
    expect(requestedFlags).toContain('ADMINS_BELOW_MINIMUM')

    fireEvent.click(screen.getByRole('tab', { name: 'Device returns' }))
    expect(await screen.findByText(/LAP-01/)).toBeInTheDocument()
    expect(screen.getByText('Waiting for IT Admin')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Software issues' }))
    expect(await screen.findByText('Cannot sign in')).toBeInTheDocument()
    expect(screen.getByText('Awaiting IT Admin')).toBeInTheDocument()
  })

  it('renders starting badge and avatarUrl on DepartmentCard', () => {
    const dept: DepartmentPageResponseDtoDataItemsItem = {
      id: 'dep-1',
      code: 'ENG',
      name: 'Engineering',
      function: null,
      status: 'ACTIVE',
      costCenter: null,
      itAdmin: null,
      itSubstitute: null,
      itCoverage: 'NONE',
      head: null,
      avatarUrl: 'https://example.invalid/eng.png',
      starting: true,
      memberCount: 5,
      warnings: [],
      effectiveFrom: '2026-01-01',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      deactivatedAt: null
    }
    render(<DepartmentCard department={dept} position={0} onOpen={vi.fn()} />)
    expect(screen.getByText('Starting')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Engineering avatar' })).toHaveAttribute('src', 'https://example.invalid/eng.png')
  })

  it('enforces <= 366 inclusive calendar days (diffDays <= 365) in TimingSummaryReport', async () => {
    server.use(
      http.get('*/api/v1/departments', () =>
        HttpResponse.json({
          success: true,
          data: { items: [], pagination: { page: 1, pageSize: 100, totalItems: 0, totalPages: 0 } }
        })
      ),
      http.get('*/api/v1/access-request-timing-summary', () =>
        HttpResponse.json({
          success: true,
          data: {
            counted: 0,
            excludedHeadWaitSeconds: 0,
            unclosedWaits: 0,
            requesterBecameHeadSteps: 0,
            medianTotalSeconds: null,
            medianApprovalSeconds: null,
            medianGrantSeconds: null,
            segments: {
              NEED: { count: 0, medianSeconds: null },
              IT_ASSESSMENT: { count: 0, medianSeconds: null },
              QUEUE_WAIT: { count: 0, medianSeconds: null },
              SPEND_DECISION: { count: 0, medianSeconds: null },
              GRANT: { count: 0, medianSeconds: null }
            },
            renewals: { count: 0, medianApprovalSeconds: null }
          }
        })
      )
    )
    wrap(<TimingSummaryReport />)
    const fromInput = screen.getByLabelText('From date')
    const toInput = screen.getByLabelText('To date')
    // 2026-01-01 to 2027-01-01 is 365 days difference = 366 inclusive calendar days -> valid
    fireEvent.change(fromInput, { target: { value: '2026-01-01' } })
    fireEvent.change(toInput, { target: { value: '2027-01-01' } })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    // 2026-01-01 to 2027-01-02 is 366 days difference = 367 inclusive calendar days -> invalid
    fireEvent.change(toInput, { target: { value: '2027-01-02' } })
    expect(await screen.findByText(/366/)).toBeInTheDocument()
  })
})
