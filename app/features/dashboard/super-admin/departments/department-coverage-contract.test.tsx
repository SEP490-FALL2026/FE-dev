import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, renderHook, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import type { DepartmentResponseDtoData } from '~/shared/api/generated/model/departments'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { useDepartmentEditor } from './hooks/use-department-editor'
import { DepartmentOverviewPanels } from './components/department-overview-panels'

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

it('shows the effective IT coverage and substitute without adding an appointment action', () => {
  render(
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
    />
  )
  expect(screen.getByText('Taylor')).toBeInTheDocument()
  expect(screen.getByText('Alex')).toBeInTheDocument()
  expect(screen.getAllByRole('button')).toHaveLength(1)
})
