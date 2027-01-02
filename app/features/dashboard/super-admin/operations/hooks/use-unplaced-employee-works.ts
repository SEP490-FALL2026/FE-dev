import { useQuery } from '@tanstack/react-query'
import {
  deviceReturnTaskList,
  getDeviceReturnTaskListQueryKey
} from '~/shared/api/generated/operations/device-return-tasks/device-return-task-list'
import {
  getOffboardingCaseListQueryKey,
  offboardingCaseList
} from '~/shared/api/generated/operations/offboarding-cases/offboarding-case-list'

export function useUnplacedEmployeeWorks(employeeId: string | undefined) {
  const offboardingsQuery = useQuery({
    queryKey: [...getOffboardingCaseListQueryKey({ employeeId }), 'all-pages'],
    enabled: Boolean(employeeId),
    queryFn: async ({ signal }) => {
      const items = []
      let page = 1
      let totalPages = 1
      while (page <= totalPages) {
        const response = await offboardingCaseList({ page, pageSize: 100, employeeId }, undefined, signal)
        const data = response.data
        if (!data) break
        items.push(...data.items)
        totalPages = data.pagination.totalPages
        page += 1
      }
      return items
    }
  })

  const deviceReturnTasksQuery = useQuery({
    queryKey: [...getDeviceReturnTaskListQueryKey({ scope: 'ALL', state: 'OPEN' }), 'all-pages'],
    enabled: Boolean(employeeId),
    queryFn: async ({ signal }) => {
      const items = []
      let page = 1
      let totalPages = 1
      while (page <= totalPages) {
        const response = await deviceReturnTaskList(
          { scope: 'ALL', state: 'OPEN', page, pageSize: 100 },
          undefined,
          signal
        )
        const data = response.data
        if (!data) break
        items.push(...data.items)
        totalPages = data.pagination.totalPages
        page += 1
      }
      return items
    }
  })

  return {
    offboardingsQuery,
    deviceReturnTasksQuery,
    matchingOffboardings: (offboardingsQuery.data ?? []).filter(
      (item) => employeeId && item.employee.id === employeeId && item.state !== 'CANCELLED' && !item.closed
    ),
    matchingDeviceTasks: (deviceReturnTasksQuery.data ?? []).filter(
      (item) => employeeId && item.employee.id === employeeId
    )
  }
}
