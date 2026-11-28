import { useQuery } from '@tanstack/react-query'
import { useApplicationGet } from '~/shared/api/generated/operations/applications'
import { getWorkspaceListQueryKey, workspaceList } from '~/shared/api/generated/operations/workspaces'

export function usePurchaseWorkspaces(applicationId: string, enabled: boolean) {
  const application = useApplicationGet(applicationId, { query: { enabled } })
  const vendorId = application.data?.data?.vendor?.id
  const workspaces = useQuery({
    queryKey: [...getWorkspaceListQueryKey({ vendorId }), 'purchase-picker'],
    enabled: enabled && !!vendorId,
    queryFn: async ({ signal }) => {
      const items = []
      let page = 1
      let pages = 1
      while (page <= pages) {
        const response = await workspaceList({ vendorId, page, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('Missing workspaces')
        items.push(...response.data.items)
        pages = response.data.pagination.totalPages
        page++
      }
      return items
    }
  })
  return { workspaces, ready: !enabled || (!!vendorId && workspaces.isSuccess && !workspaces.isFetching) }
}
