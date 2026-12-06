import { useQuery } from '@tanstack/react-query'
import { accessRequestList } from '~/shared/api/generated/operations/access-requests/access-request-list'
import { accessRequestLineList } from '~/shared/api/generated/operations/group-requests/access-request-line-list'

export type TransferOpenRequest = { id: string; group: boolean; state: string; name: string }
const ended = new Set([
  'COMPLETED',
  'FAILED',
  'WITHDRAWN',
  'DROPPED',
  'CANCELLED',
  'NEED_REJECTED',
  'SPEND_REJECTED',
  'AWAITING_IT_CLOSE'
])

export async function readTransferOpenRequests(employeeId: string, departmentId: string, signal?: AbortSignal) {
  const items: TransferOpenRequest[] = []
  for (let page = 1, pages = 1; page <= pages; page++) {
    const response = await accessRequestList(
      { employeeId, departmentId, view: 'open', page, pageSize: 100 },
      undefined,
      signal
    )
    if (!response.data) throw new Error('TRANSFER_REQUESTS_UNAVAILABLE')
    pages = response.data.pagination.totalPages
    for (const request of response.data.items) {
      if (request.type === 'GRANT' && request.beneficiary?.employeeId === employeeId && !ended.has(request.state))
        items.push({
          id: request.id,
          group: false,
          state: request.state,
          name: request.plan?.applicationName ?? request.softwareName ?? request.id
        })
      if (request.type !== 'GROUP_GRANT') continue
      for (let linePage = 1, linePages = 1; linePage <= linePages; linePage++) {
        const lines = await accessRequestLineList(request.id, { page: linePage, pageSize: 100 }, undefined, signal)
        if (!lines.data) throw new Error('TRANSFER_LINES_UNAVAILABLE')
        linePages = lines.data.pagination.totalPages
        const line = lines.data.items.find((item) => item.employee.employeeId === employeeId && !ended.has(item.state))
        if (line)
          items.push({
            id: request.id,
            group: true,
            state: line.state,
            name: request.plan?.applicationName ?? request.softwareName ?? request.id
          })
      }
    }
  }
  return items
}

export function useTransferOpenRequests(employeeId: string, departmentId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['it-transfer-open-requests', employeeId, departmentId],
    enabled,
    retry: false,
    staleTime: 0,
    queryFn: ({ signal }) => readTransferOpenRequests(employeeId, departmentId, signal)
  })
}
