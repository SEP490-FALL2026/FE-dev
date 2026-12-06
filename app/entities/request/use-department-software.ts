import { useQuery } from '@tanstack/react-query'
import {
  getMeDepartmentSoftwareListQueryKey,
  meDepartmentSoftwareList
} from '~/shared/api/generated/operations/department-software-list/me-department-software-list'

/** Read every page so filtering applications and plans never depends on the current page. */
export function useDepartmentSoftware(enabled = true) {
  return useQuery({
    queryKey: [...getMeDepartmentSoftwareListQueryKey(), 'request-picker'],
    enabled,
    queryFn: async ({ signal }) => {
      const first = await meDepartmentSoftwareList({ page: 1, pageSize: 100 }, undefined, signal)
      if (!first.data) throw new Error('Missing department software list')
      const items = [...first.data.items]
      for (let page = 2; page <= first.data.pagination.totalPages; page++) {
        const next = await meDepartmentSoftwareList({ page, pageSize: 100 }, undefined, signal)
        if (!next.data) throw new Error('Missing department software page')
        items.push(...next.data.items)
      }
      return { departmentId: first.data.departmentId, items }
    }
  })
}
