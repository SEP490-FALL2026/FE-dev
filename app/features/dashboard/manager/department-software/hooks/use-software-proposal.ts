import { departmentSoftwareProposalCreate } from '~/shared/api/generated/operations/department-software-proposals/department-software-proposal-create'
import { getDepartmentSoftwareProposalListQueryKey } from '~/shared/api/generated/operations/department-software-proposals/department-software-proposal-list'
import { getDepartmentSoftwareListQueryKey } from '~/shared/api/generated/operations/department-software-list/department-software-list'
import { getMeDepartmentSoftwareListQueryKey } from '~/shared/api/generated/operations/department-software-list/me-department-software-list'
import type { DepartmentSoftwareProposalBodyDto } from '~/shared/api/generated/model/department-software-proposals/departmentSoftwareProposalBodyDto'
import { requestContractErrorKey } from '~/entities/request/request-contract-errors'
import { useManagerAction } from '../../shared/hooks/use-manager-action'

export function useSoftwareProposal(departmentId: string, onSuccess: () => void) {
  const action = useManagerAction({
    mutationFn: (body: DepartmentSoftwareProposalBodyDto) => departmentSoftwareProposalCreate(body),
    validateSuccess: (response) => !!response.data?.proposal,
    invalidate: [
      getDepartmentSoftwareProposalListQueryKey(),
      getDepartmentSoftwareListQueryKey(departmentId),
      getMeDepartmentSoftwareListQueryKey()
    ],
    onSuccess
  })
  return { ...action, conflict: requestContractErrorKey(action.error) }
}
