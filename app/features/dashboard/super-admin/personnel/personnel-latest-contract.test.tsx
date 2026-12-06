import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { getMeGetQueryKey } from '~/shared/api/generated/operations/me/me-get'
import { EmployeeDetail } from './components/employee-detail'
import { EmployeePanel } from './components/employee-panel'
import { LeavePanel } from './components/leave-panel'

const id = '11111111-1111-4111-8111-111111111111'
const departmentId = '22222222-2222-4222-8222-222222222222'
const employee = {
  id,
  employeeCode: 'EMP-001',
  fullName: 'Contract Employee',
  workEmail: null,
  employmentType: 'STAFF',
  status: 'ACTIVE',
  workState: 'WORKING',
  hireDate: '2026-01-01',
  jobTitle: null,
  department: null,
  unplaced: true,
  account: null,
  placements: [],
  placementsHasMore: false
}
const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
})
function mount(content: React.ReactNode, self = false, url = '/dashboard/super-admin?tab=personnel') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  client.setQueryData(getMeGetQueryKey(), { success: true, data: { employee: { id: self ? id : 'someone-else' } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>{content}</MemoryRouter>
    </QueryClientProvider>
  )
}
it('hides all write actions on the logged-in Super Admin personnel profile', async () => {
  server.use(http.get(`*/api/v1/employees/${id}`, () => HttpResponse.json({ success: true, data: employee })))
  mount(<EmployeeDetail employeeId={id} onClose={vi.fn()} onCorrect={vi.fn()} />, true)
  await screen.findByText('Contract Employee')
  expect(screen.queryByRole('button', { name: 'Assign department' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Start long leave' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Edit employee information' })).toBeDisabled()
})
it('blocks a direct correction URL for the logged-in employee', async () => {
  server.use(http.get(`*/api/v1/employees/${id}`, () => HttpResponse.json({ success: true, data: employee })))
  mount(<EmployeePanel />, true, `/dashboard/super-admin/personnel/correct?employeeId=${id}`)
  await screen.findByText(/controlled procedure/i)
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
})
it('corrects a future first placement with PATCH, a reason, and only the changed fields', async () => {
  let received: unknown
  const placed = {
    ...employee,
    unplaced: false,
    department: { id: departmentId, code: 'ENG', name: 'Engineering' },
    placements: [
      { department: { id: departmentId, code: 'ENG', name: 'Engineering' }, validFrom: '2099-02-01', validTo: null }
    ]
  }
  server.use(
    http.get(`*/api/v1/employees/${id}`, () => HttpResponse.json({ success: true, data: placed })),
    http.get('*/api/v1/departments', () =>
      HttpResponse.json({
        success: true,
        data: { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } }
      })
    ),
    http.patch(`*/api/v1/employees/${id}/first-placement`, async ({ request }) => {
      received = await request.json()
      return HttpResponse.json({ success: true, data: placed })
    })
  )
  mount(<EmployeeDetail employeeId={id} onClose={vi.fn()} onCorrect={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Correct department placement' }))
  fireEvent.change(screen.getByLabelText('Effective from'), { target: { value: '2099-02-02' } })
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Correct original start date' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(received).toEqual({ effectiveFrom: '2099-02-02', reason: 'Correct original start date' }))
})
it('prefills the editable return grounds from the current leave detail', async () => {
  const leave = {
    id,
    employee: { id, fullName: 'Contract Employee' },
    status: 'ACTIVE',
    startedOn: '2026-01-01',
    approvedReturnOn: '2026-12-06',
    groundsNote: 'Approved leave decision 24',
    overdueReturn: false
  }
  server.use(
    http.get('*/api/v1/long-leaves', () =>
      HttpResponse.json({
        success: true,
        data: { items: [leave], pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 } }
      })
    ),
    http.get(`*/api/v1/long-leaves/${id}`, () => HttpResponse.json({ success: true, data: leave }))
  )
  mount(<LeavePanel />)
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm return' }))
  expect(await screen.findByDisplayValue('Approved leave decision 24')).toBeEnabled()
})
