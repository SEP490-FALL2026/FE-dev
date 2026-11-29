import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { useItManagedDepartments } from './hooks/use-it-managed-departments'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))

it('includes assigned and appointed substitute departments and excludes unassigned departments', async () => {
  vi.mocked(customAxios).mockImplementation(async (config) =>
    config.url?.endsWith('/me')
      ? { data: { employee: { id: 'it-1' }, roles: ['IT_ADMIN'] } }
      : {
          data: {
            items: [
              { id: 'assigned', itAdmin: { usable: true, employeeId: 'it-1' }, itSubstitute: null },
              { id: 'unassigned', itAdmin: null, itSubstitute: null },
              { id: 'unusable', itAdmin: { usable: false, employeeId: 'it-1' }, itSubstitute: null },
              {
                id: 'substitute',
                itAdmin: { usable: false, employeeId: 'former-it' },
                itSubstitute: { employee: { id: 'it-1' } }
              },
              { id: 'another-it', itAdmin: { usable: true, employeeId: 'it-2' }, itSubstitute: null }
            ],
            pagination: { totalPages: 1 }
          }
        }
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { result } = renderHook(() => useItManagedDepartments(), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  })
  await waitFor(() => expect(result.current.departments.isSuccess).toBe(true))
  expect(result.current.departments.data?.map((department) => department.id)).toEqual(['assigned', 'substitute'])
})
