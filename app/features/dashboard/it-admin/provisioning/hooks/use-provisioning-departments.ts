import { queryOptions } from '@tanstack/react-query'
import {
  departmentTechnicalMemberList,
  getDepartmentTechnicalMemberListQueryKey
} from '~/shared/api/generated/operations/departments/department-technical-member-list'
import { useItManagedDepartments } from '../../shared/hooks/use-it-managed-departments'

// These endpoints do not all support department filtering. Collect every page
// before applying the UI scope so later pages and totals remain correct.
export async function allProvisioningPages<T>(
  load: (page: number) => Promise<{ data: { items: T[]; pagination: { totalPages: number } } | null }>
): Promise<T[]> {
  const first = await load(1)
  if (!first.data) throw new Error('Missing provisioning page')
  const items = [...first.data.items]
  for (let page = 2; page <= first.data.pagination.totalPages; page++) {
    const next = await load(page)
    if (!next.data) throw new Error('Missing provisioning page')
    items.push(...next.data.items)
  }
  return items
}

export function useProvisioningDepartments() {
  const { me, departments } = useItManagedDepartments()
  const authorized = !me.isError && me.data?.data?.roles.includes('IT_ADMIN') === true
  return { me, departments, authorized }
}

export function provisioningMembersQueryOptions(departmentId: string) {
  return queryOptions({
    queryKey: [...getDepartmentTechnicalMemberListQueryKey(departmentId), 'all-pages'],
    queryFn: () => allProvisioningPages((page) => departmentTechnicalMemberList(departmentId, { page, pageSize: 100 }))
  })
}
