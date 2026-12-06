import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { getMeGetQueryKey } from '~/shared/api/generated/operations/me/me-get'
import { LeavePanel } from './components/leave-panel'
import { OffboardingPanel } from './components/offboarding-panel'
import { NoticePanel } from './components/notice-panel'
import { SuperAdminTransferView } from '../transfer/views/super-admin-transfer-view'

const id = '11111111-1111-4111-8111-111111111111'
const employee = { id, fullName: 'Current Administrator', employeeCode: 'ADMIN-1' }
const pagination = { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }
const page = (items: unknown[]) => HttpResponse.json({ success: true, data: { items, pagination } })
const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
})

function mount(content: React.ReactNode, parameters: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(getMeGetQueryKey(), { success: true, data: { employee } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/dashboard/super-admin?tab=personnel&${parameters}`]}>{content}</MemoryRouter>
    </QueryClientProvider>
  )
}

it.each(['list', 'detail'])('keeps own long-leave %s readable without change or return actions', async (view) => {
  const leave = {
    id,
    employee,
    status: 'ACTIVE',
    startedOn: '2026-01-01',
    startedAt: '2026-01-01T00:00:00Z',
    approvedReturnOn: '2099-01-01',
    groundsNote: 'External approved decision',
    overdueReturn: false
  }
  server.use(
    http.get('*/api/v1/long-leaves', () => page([leave])),
    http.get(`*/api/v1/long-leaves/${id}`, () => HttpResponse.json({ success: true, data: leave })),
    http.get(`*/api/v1/long-leaves/${id}/changes`, () => page([]))
  )
  mount(<LeavePanel />, view === 'detail' ? `longLeaveId=${id}` : '')
  await screen.findByText('Current Administrator')
  expect(screen.queryByRole('button', { name: 'Change approved return date' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Confirm return' })).not.toBeInTheDocument()
})

it.each(['list', 'detail'])('keeps own offboarding %s readable without personnel or handover actions', async (view) => {
  const offboarding = {
    id,
    employee,
    state: 'HANDING_OVER',
    closed: false,
    pastLastDay: false,
    lastWorkingDay: '2099-01-01',
    departureEffectiveOn: '2099-01-02',
    recordedAt: '2026-12-01T00:00:00Z',
    accessBlocked: false,
    groundsNote: 'External approved decision',
    blockers: {},
    warnings: {},
    itHandover: { state: 'PENDING', subscriptions: 2, applications: 1, handedOver: null }
  }
  server.use(
    http.get('*/api/v1/offboarding-cases', () => page([offboarding])),
    http.get(`*/api/v1/offboarding-cases/${id}`, () => HttpResponse.json({ success: true, data: offboarding })),
    http.get(`*/api/v1/offboarding-cases/${id}/rights`, () => page([])),
    http.get(`*/api/v1/offboarding-cases/${id}/changes`, () => page([]))
  )
  mount(<OffboardingPanel />, view === 'detail' ? `offboardingId=${id}` : '')
  await screen.findByText('Current Administrator')
  for (const name of ['Change last working day', 'Mark as left', 'Cancel event', 'IT Admin handover'])
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
})

it.each(['list', 'detail'])('keeps own transfer %s readable without personnel or handover actions', async (view) => {
  const transfer = {
    id,
    employee,
    status: 'PENDING',
    phase: 'PENDING',
    from: { department: { name: 'Original Department' } },
    to: { department: { name: 'New Department' } },
    effectiveOn: '2099-01-01',
    recordedAt: '2026-12-01T00:00:00Z',
    oldRights: [],
    itHandover: { state: 'PENDING', subscriptions: 2, applications: 1, handedOver: null }
  }
  server.use(
    http.get('*/api/v1/department-transfers', () => page([transfer])),
    http.get(`*/api/v1/department-transfers/${id}`, () => HttpResponse.json({ success: true, data: transfer })),
    http.get(`*/api/v1/department-transfers/${id}/changes`, () => page([]))
  )
  mount(<SuperAdminTransferView employeeId={id} onClose={vi.fn()} />, view === 'detail' ? `transferId=${id}` : '')
  await screen.findByText('Current Administrator')
  for (const name of ['Reschedule', 'Cancel event', 'IT Admin handover'])
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
})

it('keeps a direct notice URL about oneself read only', async () => {
  server.use(
    http.get(`*/api/v1/personnel-notices/${id}`, () =>
      HttpResponse.json({
        success: true,
        data: {
          id,
          employee,
          code: 'BM09-SELF',
          status: 'PENDING_VERIFICATION',
          kind: 'LONG_LEAVE',
          sender: { fullName: 'Another employee' },
          dueOn: '2099-01-01',
          note: 'Recorded outside the application'
        }
      })
    )
  )
  mount(<NoticePanel />, `noticeId=${id}`)
  await screen.findByText('Current Administrator')
  for (const name of ['Verify and record event', 'Link recorded event', 'Reject notice'])
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
})
