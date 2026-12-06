import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offboardingCaseOpenGrantTaskList } from '~/shared/api/generated/operations/offboarding-cases/offboarding-case-open-grant-task-list'
import { useOffboardingCancellationEvidence } from './offboarding-cancellation-evidence'

vi.mock('~/shared/api/generated/operations/offboarding-cases/offboarding-case-open-grant-task-list', () => ({
  offboardingCaseOpenGrantTaskList: vi.fn(),
  getOffboardingCaseOpenGrantTaskListQueryKey: (id: string) => ['case-grants', id]
}))
const response = (items: { requestId: string; status: string }[], totalPages = 1) =>
  ({
    data: { items, pagination: { totalPages } }
  }) as Awaited<ReturnType<typeof offboardingCaseOpenGrantTaskList>>
function setup() {
  const client = new QueryClient()
  return renderHook(() => useOffboardingCancellationEvidence('employee-case', 'selected-request'), {
    wrapper: ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  })
}
beforeEach(() => vi.resetAllMocks())
describe('departure cancellation evidence applicability', () => {
  it('requires evidence for an in-progress grant on a later page of the departing person case', async () => {
    vi.mocked(offboardingCaseOpenGrantTaskList)
      .mockResolvedValueOnce(response([{ requestId: 'another-request', status: 'IN_PROGRESS' }], 2))
      .mockResolvedValueOnce(response([{ requestId: 'selected-request', status: 'IN_PROGRESS' }], 2))
    const { result } = setup()
    await waitFor(() => expect(result.current.data).toBe(true))
    expect(offboardingCaseOpenGrantTaskList).toHaveBeenLastCalledWith(
      'employee-case',
      { page: 2, pageSize: 100 },
      undefined,
      expect.any(AbortSignal)
    )
  })
  it('does not require evidence for a queued grant or a different request', async () => {
    vi.mocked(offboardingCaseOpenGrantTaskList).mockResolvedValue(
      response([
        { requestId: 'selected-request', status: 'QUEUED' },
        { requestId: 'another-request', status: 'IN_PROGRESS' }
      ])
    )
    const { result } = setup()
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toBe(false)
  })
})
