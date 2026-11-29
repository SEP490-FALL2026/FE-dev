import { useQuery } from '@tanstack/react-query'
import type { DeviceDetailResponseDtoData } from '~/shared/api/generated/model/devices'
import {
  unplacedWorkDesignationList,
  getUnplacedWorkDesignationListQueryKey
} from '~/shared/api/generated/operations/departments/unplaced-work-designation-list'
import { useItManagedDepartments } from '../../shared/hooks/use-it-managed-departments'

export function useDeviceAccess(device?: DeviceDetailResponseDtoData) {
  const { me, departments } = useItManagedDepartments()
  const employeeId = me.data?.data?.employee.id
  const authorized = !me.isError && !me.isFetching && me.data?.data?.roles.includes('IT_ADMIN') === true
  const unplaced = device?.custody === 'ASSIGNED' && !!device.holder && !device.currentDepartment
  const params = { workKind: 'DEVICE' as const, state: 'ACTIVE' as const, employeeId: device?.holder?.id }
  const designation = useQuery({
    queryKey: [...getUnplacedWorkDesignationListQueryKey(params), 'device-access'],
    enabled: authorized && unplaced,
    retry: false,
    queryFn: async ({ signal }) => {
      const items = []
      let page = 1
      let totalPages = 1
      while (page <= totalPages) {
        const result = await unplacedWorkDesignationList({ ...params, page, pageSize: 100 }, undefined, signal)
        if (!result.data) throw new Error('Missing device designation page')
        items.push(...result.data.items)
        totalPages = result.data.pagination.totalPages
        page++
      }
      return items
    }
  })
  const managedDepartments =
    authorized && !departments.isError && !departments.isFetching ? (departments.data ?? []) : []
  const responsible =
    authorized &&
    (device?.custody === 'IN_STOCK' ||
      (device?.custody === 'ASSIGNED' &&
        (managedDepartments.some((department) => department.id === device.currentDepartment?.id) ||
          (unplaced &&
            !designation.isError &&
            !designation.isFetching &&
            designation.data?.some(
              (item) =>
                item.workKind === 'DEVICE' &&
                item.workId === device.id &&
                !item.endedAt &&
                item.designee.usable &&
                item.designee.id === employeeId
            ) === true))))
  return {
    me,
    departments,
    designation,
    unplaced,
    authorized,
    managedDepartments,
    canChangeHolder: responsible && device?.condition === 'USABLE',
    canRetire: responsible
  }
}
