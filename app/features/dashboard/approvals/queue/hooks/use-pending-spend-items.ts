import { useQuery } from '@tanstack/react-query'
import { spendApprovalList } from '~/shared/api/generated/operations/spend-approvals/spend-approval-list'

type PendingItem = NonNullable<Awaited<ReturnType<typeof spendApprovalList>>['data']>['items'][number]

export function nextTicketItem(items: PendingItem[], requestId: string, ticketId: string, position: number) {
  const remaining = items
    .filter((item) => item.requestId !== requestId && item.ticketRef?.id === ticketId)
    .sort((a, b) => (a.ticketRef?.position ?? 0) - (b.ticketRef?.position ?? 0))
  return remaining.find((item) => (item.ticketRef?.position ?? 0) > position) ?? remaining[0]
}

export function usePendingSpendItems(enabled = true) {
  return useQuery({
    queryKey: ['approvals-pending-sequence'],
    enabled,
    retry: false,
    queryFn: async ({ signal }) => {
      const items = []
      let page = 1
      let totalPages = 1
      while (page <= totalPages) {
        const result = await spendApprovalList({ page, pageSize: 100 }, undefined, signal)
        if (!result.data) throw new Error('Missing spend queue page')
        items.push(...result.data.items)
        totalPages = result.data.pagination.totalPages
        page++
      }
      return items
    }
  })
}
