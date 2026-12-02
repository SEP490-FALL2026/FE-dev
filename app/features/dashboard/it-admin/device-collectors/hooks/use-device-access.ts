import { useQuery } from '@tanstack/react-query'
import type { DeviceDetailResponseDtoData } from '~/shared/api/generated/model/devices'
import type { DeviceReturnTaskPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/device-return-tasks'
import {
  unplacedWorkDesignationList,
  getUnplacedWorkDesignationListQueryKey
} from '~/shared/api/generated/operations/departments/unplaced-work-designation-list'
import { useItManagedDepartments } from '../../shared/hooks/use-it-managed-departments'

export function useDeviceAccess(device?: DeviceDetailResponseDtoData) {
  const { me, departments } = useItManagedDepartments()
  const employeeId = me.data?.data?.employee?.id
  const authorized = !me.isError && !me.isFetching && me.data?.data?.roles?.includes('IT_ADMIN') === true
  const unplaced =
    (device?.custody === 'ASSIGNED' || device?.custody === 'AWAITING_RETURN') &&
    !!device.holder &&
    !device.currentDepartment &&
    !device.openReturnTask?.departmentId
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
  const hasActiveDesignation =
    unplaced &&
    !designation.isError &&
    !designation.isFetching &&
    designation.data?.some(
      (item) =>
        item.workKind === 'DEVICE' &&
        item.workId === device?.id &&
        !item.endedAt &&
        item.designee.usable &&
        item.designee.id === employeeId
    ) === true

  const inStock = device?.custody === 'IN_STOCK'
  const assigned = device?.custody === 'ASSIGNED'
  const awaitingReturn = device?.custody === 'AWAITING_RETURN'
  const inChargeOfAssigned =
    assigned &&
    (managedDepartments.some((department) => department.id === device.currentDepartment?.id) || hasActiveDesignation)
  const responsible = authorized && (inStock || inChargeOfAssigned)

  const openTask = device?.openReturnTask
  const isSelfDeparting = !!employeeId && device?.holder?.id === employeeId
  const canActOnOpenReturnTask =
    authorized &&
    awaitingReturn &&
    !isSelfDeparting &&
    !openTask?.waiting &&
    (openTask?.actingItAdmins.some((admin) => admin.id === employeeId) === true ||
      (!!openTask?.departmentId && managedDepartments.some((department) => department.id === openTask.departmentId)) ||
      hasActiveDesignation)

  const canCompleteTask = (task: DeviceReturnTaskPageResponseDtoDataItemsItem) => {
    if (!authorized || !employeeId || task.state !== 'OPEN' || task.waiting) return false
    if (task.employee.id === employeeId) return false
    if (task.actingItAdmins.some((admin) => admin.id === employeeId)) return true
    if (task.department?.id && managedDepartments.some((department) => department.id === task.department?.id))
      return true
    return false
  }

  return {
    me,
    departments,
    designation,
    employeeId,
    unplaced,
    authorized,
    managedDepartments,
    isSelfDeparting,
    canEdit: responsible,
    canChangeHolder: responsible && device?.condition === 'USABLE',
    canReturn: (authorized && inChargeOfAssigned) || canActOnOpenReturnTask,
    canReplace: authorized && inChargeOfAssigned && device?.condition === 'USABLE',
    canChangeCondition: responsible,
    canRetire: responsible,
    canVoid: authorized && inStock && !device?.lastEnd,
    canEnableCollector:
      authorized && inChargeOfAssigned && !!device?.registrationId && device?.collectorInstalled === false,
    canCompleteReturnTask: canActOnOpenReturnTask,
    canActivate: responsible && device?.condition === 'USABLE',
    canManageActivations: responsible,
    canCompleteTask
  }
}
