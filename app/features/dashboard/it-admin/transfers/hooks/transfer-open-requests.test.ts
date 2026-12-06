import { describe, expect, it, vi } from 'vitest'
import { accessRequestList } from '~/shared/api/generated/operations/access-requests/access-request-list'
import { accessRequestLineList } from '~/shared/api/generated/operations/group-requests/access-request-line-list'
import { readTransferOpenRequests } from './use-transfer-open-requests'

vi.mock('~/shared/api/generated/operations/access-requests/access-request-list', () => ({ accessRequestList: vi.fn() }))
vi.mock('~/shared/api/generated/operations/group-requests/access-request-line-list', () => ({
  accessRequestLineList: vi.fn()
}))
describe('transfer request selection', () => {
  it('uses the transferred employee line even when another beneficiary is executing, across pages', async () => {
    vi.mocked(accessRequestList).mockResolvedValue({
      data: {
        items: [{ id: 'group', type: 'GROUP_GRANT', state: 'EXECUTING', plan: { applicationName: 'Software' } }],
        pagination: { totalPages: 1 }
      }
    } as Awaited<ReturnType<typeof accessRequestList>>)
    vi.mocked(accessRequestLineList)
      .mockResolvedValueOnce({
        data: { items: [{ employee: { employeeId: 'other' }, state: 'EXECUTING' }], pagination: { totalPages: 2 } }
      } as Awaited<ReturnType<typeof accessRequestLineList>>)
      .mockResolvedValueOnce({
        data: { items: [{ employee: { employeeId: 'employee' }, state: 'APPROVED' }], pagination: { totalPages: 2 } }
      } as Awaited<ReturnType<typeof accessRequestLineList>>)
    await expect(readTransferOpenRequests('employee', 'old-department')).resolves.toEqual([
      { id: 'group', group: true, state: 'APPROVED', name: 'Software' }
    ])
    expect(accessRequestList).toHaveBeenCalledWith(
      expect.objectContaining({ employeeId: 'employee', departmentId: 'old-department', view: 'open' }),
      undefined,
      undefined
    )
    expect(accessRequestLineList).toHaveBeenLastCalledWith('group', { page: 2, pageSize: 100 }, undefined, undefined)
  })
})
