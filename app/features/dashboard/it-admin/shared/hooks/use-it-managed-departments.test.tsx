import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { useItManagedDepartments } from './use-it-managed-departments'

vi.mock('~/shared/api/generated/operations/me/me-get', () => ({
  useMeGet: () => ({ data: { data: { employee: { id: 'it-1' }, roles: ['IT_ADMIN'] } }, isError: false })
}))
vi.mock('~/shared/api/generated/operations/departments/department-list', () => ({
  getDepartmentListQueryKey: () => ['departments'],
  departmentList: async () => ({
    data: {
      items: [
        { id: 'primary', itAdmin: { employeeId: 'it-1', usable: true }, itSubstitute: null },
        { id: 'substitute', itAdmin: null, itSubstitute: { employee: { id: 'it-1' } } }
      ],
      pagination: { totalPages: 1 }
    }
  })
}))

it('offers only departments where the IT Admin is the usable primary assignee', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const { result } = renderHook(() => useItManagedDepartments(), { wrapper })
  await waitFor(() => expect(result.current.departments.isSuccess).toBe(true))
  expect(result.current.departments.data?.map((department) => department.id)).toEqual(['primary'])
})
