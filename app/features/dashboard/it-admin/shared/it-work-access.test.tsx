import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { useItWorkAccess } from './hooks/use-it-work-access'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
let actor = 'it-1'
let departments: object[] = []
let designations: object[] = []
beforeEach(() => {
  vi.resetAllMocks()
  actor = 'it-1'
  departments = []
  designations = []
  request.mockImplementation(async (config) => {
    if (config.url?.endsWith('/me')) return { data: { employee: { id: actor }, roles: ['IT_ADMIN'] } }
    return {
      data: {
        items: config.url?.endsWith('/unplaced-work-designations') ? designations : departments,
        pagination: { totalPages: 1 }
      }
    }
  })
})
function mount(departmentId: string | null, work?: Parameters<typeof useItWorkAccess>[1]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return {
    client,
    ...renderHook(() => useItWorkAccess(departmentId, work), {
      wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
    })
  }
}
it('does not treat a readable department without IT coverage as assigned work', async () => {
  departments = [{ id: 'dept-1', itAdmin: null, itSubstitute: null }]
  const { result } = mount('dept-1')
  await waitFor(() => expect(result.current.ready).toBe(true))
  expect(result.current.canAct).toBe(false)
})
it.each(['in-charge', 'substitute'])('allows the current %s and loses access after reassignment', async (kind) => {
  departments = [
    {
      id: 'dept-1',
      itAdmin: { usable: true, employeeId: kind === 'in-charge' ? actor : 'other-it' },
      itSubstitute: kind === 'substitute' ? { employee: { id: actor } } : null
    }
  ]
  const { result, client } = mount('dept-1')
  await waitFor(() => expect(result.current.canAct).toBe(true))
  departments = [{ id: 'dept-1', itAdmin: { usable: true, employeeId: 'other-it' }, itSubstitute: null }]
  await client.invalidateQueries()
  await waitFor(() => expect(result.current.ready && !result.current.canAct).toBe(true))
})
it('requires an active usable designation for the exact unplaced work, not merely the same employee', async () => {
  const work = { workKind: 'OFFBOARDING_CASE' as const, workId: 'case-1', employeeId: 'employee-1' }
  const employee = { id: work.employeeId }
  designations = [
    { ...work, employee, workId: 'other-case', designee: { id: actor, usable: true }, endedAt: null },
    { ...work, employee, designee: { id: actor, usable: true }, endedAt: '2026-11-30T00:00:00Z' }
  ]
  const { result, client } = mount(null, work)
  await waitFor(() => expect(result.current.ready).toBe(true))
  expect(result.current.canAct).toBe(false)
  designations = [{ ...work, employee, designee: { id: actor, usable: true }, endedAt: null }]
  await client.invalidateQueries()
  await waitFor(() => expect(result.current.canAct).toBe(true))
  designations = [{ ...work, employee, designee: { id: actor, usable: false }, endedAt: null }]
  await client.invalidateQueries()
  await waitFor(() => expect(result.current.ready && !result.current.canAct).toBe(true))
})
it('fails closed after permission refresh errors instead of using previously allowed data', async () => {
  departments = [{ id: 'dept-1', itAdmin: { usable: true, employeeId: actor }, itSubstitute: null }]
  const { result, client } = mount('dept-1')
  await waitFor(() => expect(result.current.canAct).toBe(true))
  request.mockRejectedValue(new Error('read unavailable'))
  await client.invalidateQueries()
  await waitFor(() => expect(result.current.canAct).toBe(false))
})
