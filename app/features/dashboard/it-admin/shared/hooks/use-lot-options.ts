import { useQuery } from '@tanstack/react-query'
import { workspaceList, getWorkspaceListQueryKey } from '~/shared/api/generated/operations/workspaces'
import { contractList, getContractListQueryKey } from '~/shared/api/generated/operations/contracts'

export function useLotOptions(vendorId: string, includeWorkspaces = false) {
  const contracts = useQuery({
    queryKey: [...getContractListQueryKey(), 'lot-picker', vendorId],
    enabled: !!vendorId,
    queryFn: async ({ signal }) => {
      const items = []
      for (let page = 1, pages = 1; page <= pages; page++) {
        const response = await contractList({ vendorId, page, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('Missing contract page')
        items.push(...response.data.items.filter((item) => item.vendor?.id === vendorId))
        pages = response.data.pagination.totalPages
      }
      return items
    }
  })
  const workspaces = useQuery({
    queryKey: [...getWorkspaceListQueryKey({ vendorId }), 'lot-picker'],
    enabled: !!vendorId && includeWorkspaces,
    queryFn: async ({ signal }) => {
      const items = []
      for (let page = 1, pages = 1; page <= pages; page++) {
        const response = await workspaceList({ vendorId, page, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('Missing workspace page')
        items.push(...response.data.items)
        pages = response.data.pagination.totalPages
      }
      return items
    }
  })
  return { contracts, workspaces }
}
