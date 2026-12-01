import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { useRecommendationAccess } from './hooks/use-recommendation-access'
import { getMeGetQueryKey } from '~/shared/api/generated/operations/me/me-get'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
beforeEach(() => vi.resetAllMocks())

it('revokes action access when the IT role changes even if the department roster is cached', async () => {
  let role = 'IT_ADMIN'
  vi.mocked(customAxios).mockImplementation(async (config) => {
    if (config.url?.endsWith('/me')) return { data: { roles: [role], employee: { id: 'it-1' } } }
    if (config.url?.endsWith('/departments'))
      return {
        data: {
          items: [{ id: 'dept-1', itAdmin: { usable: true, employeeId: 'it-1' } }],
          pagination: { totalPages: 1 }
        }
      }
    return { data: { items: [{ id: 'employee-1' }], pagination: { totalPages: 1 } } }
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { result } = renderHook(() => useRecommendationAccess('employee-1'), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  })
  await waitFor(() => expect(result.current.canAct).toBe(true))
  role = 'EMPLOYEE'
  await client.refetchQueries({ queryKey: getMeGetQueryKey() })
  await waitFor(() => expect(result.current.canAct).toBe(false))
})

it.each([true, false])('requires the holder in the currently managed department: %s', async (managed) => {
  vi.mocked(customAxios).mockImplementation(async (config) => {
    if (config.url?.endsWith('/me')) return { data: { roles: ['IT_ADMIN'], employee: { id: 'it-1' } } }
    if (config.url?.endsWith('/departments'))
      return {
        data: {
          items: [{ id: 'dept-1', itAdmin: { usable: true, employeeId: 'it-1' } }],
          pagination: { totalPages: 1 }
        }
      }
    return {
      data: {
        items: config.params?.page === 2 && managed ? [{ id: 'employee-1' }] : [],
        pagination: { totalPages: 2 }
      }
    }
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { result } = renderHook(() => useRecommendationAccess('employee-1'), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  })
  await waitFor(() => expect(result.current.ready).toBe(true))
  expect(result.current.canAct).toBe(managed)
  expect(
    vi
      .mocked(customAxios)
      .mock.calls.some(([config]) => config.url?.endsWith('/technical-members') && config.params?.page === 2)
  ).toBe(true)
})
