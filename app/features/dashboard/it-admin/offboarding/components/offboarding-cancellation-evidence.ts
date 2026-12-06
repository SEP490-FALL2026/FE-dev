import { useQuery } from '@tanstack/react-query'
import {
  offboardingCaseOpenGrantTaskList,
  getOffboardingCaseOpenGrantTaskListQueryKey
} from '~/shared/api/generated/operations/offboarding-cases/offboarding-case-open-grant-task-list'

// A departure only needs proof when a grant is already in progress. Read all
// pages: the task for this request may be outside the visible page of the case.
export function useOffboardingCancellationEvidence(caseId: string, requestId?: string) {
  return useQuery({
    queryKey: [...getOffboardingCaseOpenGrantTaskListQueryKey(caseId), 'cancellation-evidence', requestId],
    enabled: !!requestId,
    retry: false,
    staleTime: 0,
    queryFn: async ({ signal }) => {
      let needsEvidence = false
      for (let page = 1, pages = 1; page <= pages; page++) {
        const result = await offboardingCaseOpenGrantTaskList(caseId, { page, pageSize: 100 }, undefined, signal)
        if (!result.data) throw new Error('CANCELLATION_TASKS_UNAVAILABLE')
        needsEvidence ||= result.data.items.some(
          (task) => task.requestId === requestId && task.status === 'IN_PROGRESS'
        )
        pages = result.data.pagination.totalPages
      }
      return needsEvidence
    }
  })
}
