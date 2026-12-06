import { useQueryClient } from '@tanstack/react-query'
import type { MeGet200 } from '~/shared/api/generated/model'
import { getMeGetQueryKey } from '~/shared/api/generated/operations/me/me-get'

export function useLoggedInEmployeeId() {
  const queryClient = useQueryClient()
  return queryClient.getQueryData<MeGet200>(getMeGetQueryKey())?.data?.employee.id
}

export function useSelfPersonnel(employeeId: string) {
  return useLoggedInEmployeeId() === employeeId
}
