import { useQuery } from '@tanstack/react-query'
import {
  departmentTechnicalMemberList,
  getDepartmentTechnicalMemberListQueryKey
} from '~/shared/api/generated/operations/departments/department-technical-member-list'
import { useItManagedDepartments } from '../../shared/hooks/use-it-managed-departments'

export function useRecommendationAccess(employeeId: string | null | undefined) {
  const { me, departments } = useItManagedDepartments()
  const authorized = me.isSuccess && !me.isFetching && me.data?.data?.roles?.includes('IT_ADMIN') === true
  const scopeReady = authorized && departments.isSuccess && !departments.isFetching
  const scope = departments.data ?? []
  // The recommendation DTO has no department. Resolve the holder through the scoped
  // technical directory; subscription ownership and cost centres do not grant access.
  const holderDepartment = useQuery({
    queryKey: [
      ...getDepartmentTechnicalMemberListQueryKey(''),
      'recommendation-access',
      employeeId,
      scope.map((item) => item.id)
    ],
    enabled: !!employeeId && scopeReady && scope.length > 0,
    retry: false,
    queryFn: async ({ signal }) => {
      for (const department of scope) {
        let page = 1
        let totalPages = 1
        while (page <= totalPages) {
          const response = await departmentTechnicalMemberList(
            department.id,
            { page, pageSize: 100 },
            undefined,
            signal
          )
          if (!response.data) throw new Error('Missing technical members page')
          if (response.data.items.some((item) => item.id === employeeId)) return department.id
          totalPages = response.data.pagination.totalPages
          page++
        }
      }
      return null
    }
  })
  const ready = scopeReady && (scope.length === 0 || (holderDepartment.isSuccess && !holderDepartment.isFetching))
  return { ready, canAct: ready && !!employeeId && scope.some((department) => department.id === holderDepartment.data) }
}
