import { useQuery, type QueryClient } from '@tanstack/react-query'
import {
  getUnplacedWorkDesignationListQueryKey,
  unplacedWorkDesignationList
} from '~/shared/api/generated/operations/departments/unplaced-work-designation-list'
import type { UnplacedWorkDesignationListWorkKind } from '~/shared/api/generated/model/departments'
import { useItManagedDepartments } from './use-it-managed-departments'

type UnplacedWork = { employeeId: string; workId: string; workKind: UnplacedWorkDesignationListWorkKind }

export function refreshItWorkAccess(client: QueryClient) {
  return client.invalidateQueries({
    predicate: (query) =>
      query.queryKey.some(
        (part) => typeof part === 'string' && /\/api\/v1\/(departments|unplaced-work-designations)(\/|$)/.test(part)
      )
  })
}

export function useItWorkAccess(departmentId: string | null | undefined, work?: UnplacedWork) {
  const { me, departments } = useItManagedDepartments()
  const employeeId = me.data?.data?.employee?.id
  const authorized = me.isSuccess && !me.isFetching && me.data?.data?.roles?.includes('IT_ADMIN') === true
  const unplaced = !departmentId && !!work
  const params = { state: 'ACTIVE' as const, employeeId: work?.employeeId, workKind: work?.workKind }
  const designation = useQuery({
    queryKey: getUnplacedWorkDesignationListQueryKey(params),
    enabled: authorized && unplaced,
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async ({ signal }) => {
      const items = []
      let page = 1
      let totalPages = 1
      while (page <= totalPages) {
        const response = await unplacedWorkDesignationList({ ...params, page, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('Missing work designations')
        items.push(...response.data.items)
        totalPages = response.data.pagination.totalPages
        page++
      }
      return items
    }
  })
  const scopeReady = unplaced
    ? designation.isSuccess && !designation.isFetching
    : departments.isSuccess && !departments.isFetching
  const ready = me.isSuccess && !me.isFetching && (!authorized || scopeReady)
  const canAct =
    authorized &&
    scopeReady &&
    (unplaced
      ? designation.data?.some(
          (item) =>
            item.workId === work.workId &&
            item.workKind === work.workKind &&
            item.employee.id === work.employeeId &&
            !item.endedAt &&
            item.designee.usable &&
            item.designee.id === employeeId
        ) === true
      : !!departmentId && departments.data?.some((department) => department.id === departmentId) === true)
  return { canAct, ready, me, departments, designation }
}
