import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import type { DepartmentResponseDtoData } from '~/shared/api/generated/model/departments'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { useDepartmentEditor } from './hooks/use-department-editor'
import { DepartmentOverviewPanels } from './components/department-overview-panels'
import { DepartmentItSubstitutePanel } from './components/department-it-substitute-panel'

const department: NonNullable<DepartmentResponseDtoData> = {
  id: '00000000-0000-4000-8000-000000000001',
  code: 'ENG',
  name: 'Engineering',
  function: null,
  status: 'ACTIVE',
  effectiveFrom: '2026-01-01',
  costCenter: null,
  itAdmin: null,
  itSubstitute: null,
  itCoverage: 'NONE',
  avatarUrl: null,
  starting: false,
  head: null,
  memberCount: 4,
  warnings: [],
  createdAt: '',
  updatedAt: '',
  deactivatedAt: null,
  successor: null,
  headHistory: [],
  headHistoryHasMore: false
}
const employeeId = '00000000-0000-4000-8000-000000000002'
const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
beforeEach(async () => {
  await setAppLanguage('en', false)
})

it('accepts an over-limit IT assignment and warns after the authoritative readback', async () => {
  const warning = vi.spyOn(toast, 'warning')
  const success = vi.spyOn(toast, 'success')
  const close = vi.fn()
  let received: unknown
  let readbacks = 0
  const updated = { ...department, itAdmin: { employeeId, employeeCode: 'IT-02', fullName: 'Alex', usable: true } }
  server.use(
    http.patch('*/api/v1/departments/:id', async ({ request }) => {
      received = await request.json()
      return HttpResponse.json({
        success: true,
        data: { ...updated, itAdminLoad: { employeeId, inChargeCount: 5, substituteCount: 2, overLimit: true } }
      })
    }),
    http.get('*/api/v1/departments/:id', () => {
      readbacks += 1
      return HttpResponse.json({ success: true, data: updated })
    })
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const { result } = renderHook(() => useDepartmentEditor(department, close), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  })
  await act(async () => {
    await result.current.save({
      name: department.name,
      function: null,
      itAdminEmployeeId: employeeId,
      headChange: 'keep',
      employeeId: '',
      effectiveFrom: ''
    })
  })
  expect(received).toEqual({ itAdminEmployeeId: employeeId })
  expect(readbacks).toBe(1)
  expect(warning).toHaveBeenCalledWith(expect.stringContaining('5 departments'), { id: 'admin-department-edit' })
  expect(warning).toHaveBeenCalledWith(expect.stringContaining('2'), expect.anything())
  expect(success).not.toHaveBeenCalled()
  expect(close).toHaveBeenCalledOnce()
  expect(result.current.pending).toBe(false)
})

it('shows effective IT coverage and wires appoint/end substitute actions when handlers are provided', () => {
  const onEndSubstitute = vi.fn()
  const onAppointSubstitute = vi.fn()
  const { rerender } = render(
    <DepartmentOverviewPanels
      department={{
        ...department,
        itCoverage: 'SUBSTITUTE',
        itAdmin: { employeeId, employeeCode: 'IT-02', fullName: 'Alex', usable: false },
        itSubstitute: {
          id: 'sub-1',
          appointedAt: '2026-11-28T00:00:00Z',
          employee: { id: 'other-it', fullName: 'Taylor' }
        }
      }}
      onViewHistory={vi.fn()}
      historyOpening={false}
      historyOpen={false}
      onEndSubstitute={onEndSubstitute}
    />
  )
  expect(screen.getByText('Taylor')).toBeInTheDocument()
  expect(screen.getByText('Alex')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'End substitute' }))
  expect(onEndSubstitute).toHaveBeenCalledWith({ id: 'sub-1', name: 'Taylor' })

  rerender(
    <DepartmentOverviewPanels
      department={{
        ...department,
        itCoverage: 'NONE',
        itAdmin: { employeeId, employeeCode: 'IT-02', fullName: 'Alex', usable: false },
        itSubstitute: null
      }}
      onViewHistory={vi.fn()}
      historyOpening={false}
      historyOpen={false}
      onAppointSubstitute={onAppointSubstitute}
    />
  )
  fireEvent.click(screen.getByRole('button', { name: 'Appoint IT substitute' }))
  expect(onAppointSubstitute).toHaveBeenCalledOnce()
})

it('appoints a department IT substitute, warns when overLimit, and ends an active substitute', async () => {
  const warning = vi.spyOn(toast, 'warning')
  const success = vi.spyOn(toast, 'success')
  const substituteEmployeeId = '00000000-0000-4000-8000-000000000009'
  const substituteId = '00000000-0000-4000-8000-000000000010'
  let appointedBody: unknown
  let endedId: string | undefined
  const requestedStates: (string | null)[] = []

  const activeItem = {
    id: substituteId,
    department: { id: department.id, code: department.code, name: department.name },
    substitute: { id: substituteEmployeeId, fullName: 'Taylor' },
    replaced: { id: employeeId, fullName: 'Alex' },
    reason: 'Covering while Alex is on leave',
    appointedAt: '2026-11-28T00:00:00Z',
    endedAt: null,
    endCause: null
  }

  server.use(
    http.get('*/api/v1/department-it-substitutes', ({ request }) => {
      requestedStates.push(new URL(request.url).searchParams.get('state'))
      return HttpResponse.json({
        success: true,
        data: {
          items: [activeItem],
          pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }
        }
      })
    }),
    http.get('*/api/v1/it-admins', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [
            { employeeId, fullName: 'Alex', appUserId: 'user-alex' },
            { employeeId: substituteEmployeeId, fullName: 'Taylor', appUserId: 'user-taylor' }
          ],
          pagination: { page: 1, pageSize: 20, totalItems: 2, totalPages: 1 }
        }
      })
    ),
    http.post('*/api/v1/departments/:id/it-substitutes', async ({ request }) => {
      appointedBody = await request.json()
      return HttpResponse.json(
        {
          success: true,
          data: {
            substitute: activeItem,
            itAdminLoad: { employeeId: substituteEmployeeId, inChargeCount: 4, substituteCount: 2, overLimit: true }
          }
        },
        { status: 201 }
      )
    }),
    http.post('*/api/v1/department-it-substitutes/:id/end', ({ params }) => {
      endedId = String(params.id)
      return HttpResponse.json(
        {
          success: true,
          data: { ...activeItem, endedAt: '2026-12-01T00:00:00Z', endCause: 'MANUAL' }
        },
        { status: 201 }
      )
    })
  )

  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const onCloseAppoint = vi.fn()
  const onCloseEnd = vi.fn()
  const { rerender } = render(
    <QueryClientProvider client={client}>
      <DepartmentItSubstitutePanel
        department={{ ...department, itAdmin: { employeeId, employeeCode: 'IT-02', fullName: 'Alex', usable: false } }}
        active
        appointOpen
        onOpenAppoint={vi.fn()}
        onCloseAppoint={onCloseAppoint}
        endingSubstitute={null}
        onRequestEnd={vi.fn()}
        onCloseEnd={onCloseEnd}
      />
    </QueryClientProvider>
  )

  const dialog = await screen.findByRole('dialog')
  fireEvent.click(await within(dialog).findByRole('combobox', { name: /Substitute IT Admin/ }))
  expect(screen.queryByRole('option', { name: 'Alex' })).not.toBeInTheDocument()
  fireEvent.click(await screen.findByRole('option', { name: 'Taylor' }))
  fireEvent.change(within(dialog).getByLabelText(/Reason/), {
    target: { value: '  Covering while Alex is on leave  ' }
  })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Appoint substitute' }))

  await waitFor(() =>
    expect(appointedBody).toEqual({
      substituteEmployeeId,
      reason: 'Covering while Alex is on leave'
    })
  )
  await waitFor(() => expect(warning).toHaveBeenCalledWith(expect.stringContaining('4 departments'), expect.anything()))
  expect(onCloseAppoint).toHaveBeenCalledOnce()

  rerender(
    <QueryClientProvider client={client}>
      <DepartmentItSubstitutePanel
        department={department}
        active
        appointOpen={false}
        onOpenAppoint={vi.fn()}
        onCloseAppoint={onCloseAppoint}
        endingSubstitute={{ id: substituteId, name: 'Taylor' }}
        onRequestEnd={vi.fn()}
        onCloseEnd={onCloseEnd}
      />
    </QueryClientProvider>
  )

  const endDialog = await screen.findByRole('dialog')
  fireEvent.click(within(endDialog).getByRole('button', { name: 'End substitute' }))
  await waitFor(() => expect(endedId).toBe(substituteId))
  await waitFor(() => expect(success).toHaveBeenCalled())
  expect(onCloseEnd).toHaveBeenCalledOnce()
  expect(requestedStates).toContain('ALL')
})
