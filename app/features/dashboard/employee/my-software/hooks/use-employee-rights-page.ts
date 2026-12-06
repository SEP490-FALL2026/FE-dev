import { useQuery } from '@tanstack/react-query'
import {
  meSoftwareRightList,
  getMeSoftwareRightListQueryKey
} from '~/shared/api/generated/operations/me/me-software-right-list'
import type { MeSoftwareRightListParams } from '~/shared/api/generated/model/me'

/** The API has no plan filter. A notification filter must inspect every page, not just the visible page. */
export function useEmployeeRightsPage(params: MeSoftwareRightListParams, planId: string | null) {
  return useQuery({
    queryKey: planId ? [...getMeSoftwareRightListQueryKey(params), { planId }] : getMeSoftwareRightListQueryKey(params),
    queryFn: async ({ signal }) => {
      if (!planId) return meSoftwareRightList(params, undefined, signal)
      const first = await meSoftwareRightList({ view: params.view, page: 1, pageSize: 100 }, undefined, signal)
      if (!first.data) return first
      const items = [...first.data.items]
      for (let page = 2; page <= first.data.pagination.totalPages; page++) {
        const response = await meSoftwareRightList({ view: params.view, page, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('SOFTWARE_RIGHTS_PAGE_EMPTY')
        items.push(...response.data.items)
      }
      const filtered = items.filter((item) => item.plan.id === planId)
      return {
        ...first,
        data: {
          ...first.data,
          items: filtered,
          pagination: { page: 1, pageSize: 100, totalItems: filtered.length, totalPages: 1 }
        }
      }
    }
  })
}
