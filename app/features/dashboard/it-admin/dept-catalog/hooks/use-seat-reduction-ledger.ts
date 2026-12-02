import { useQuery } from '@tanstack/react-query'
import {
  getSubscriptionLineSeatChangeListQueryKey,
  subscriptionLineSeatChangeList
} from '~/shared/api/generated/operations/subscription-lines'

export function useSeatReductionLedger(lineId: string) {
  return useQuery({
    queryKey: [...getSubscriptionLineSeatChangeListQueryKey(lineId), 'reduction-all-pages'],
    queryFn: async ({ signal }) => {
      const items = []
      let page = 1
      let pages = 1
      while (page <= pages) {
        const response = await subscriptionLineSeatChangeList(lineId, { page, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('Missing seat ledger')
        items.push(...response.data.items)
        pages = response.data.pagination.totalPages
        page++
      }
      return items
    }
  })
}
