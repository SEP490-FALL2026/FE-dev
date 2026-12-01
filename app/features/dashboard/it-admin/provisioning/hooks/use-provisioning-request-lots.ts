import { useQuery } from '@tanstack/react-query'
import {
  licenseLotList,
  licenseLotGet,
  getLicenseLotListQueryKey
} from '~/shared/api/generated/operations/license-lots'

export function useProvisioningRequestLots(planId: string | undefined, requestId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: [...getLicenseLotListQueryKey({ planId }), 'request-lots', requestId],
    enabled: enabled && !!planId && !!requestId,
    queryFn: async ({ signal }) => {
      const items = []
      for (let page = 1, pages = 1; page <= pages; page++) {
        const response = await licenseLotList({ planId, page, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('Missing license lot page')
        for (const lot of response.data.items) {
          if (lot.purpose !== 'REQUEST') continue
          const detail = await licenseLotGet(lot.id, undefined, signal)
          if (detail.data?.requestId === requestId) items.push(detail.data)
        }
        pages = response.data.pagination.totalPages
      }
      return items
    }
  })
}
