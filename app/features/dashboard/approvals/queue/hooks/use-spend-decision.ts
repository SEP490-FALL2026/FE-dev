import { useQueryClient } from '@tanstack/react-query'
import { useSpendApprovalDecide } from '~/shared/api/generated/operations/spend-approvals/spend-approval-decide'
import { useSpendApprovalLineDecide } from '~/shared/api/generated/operations/group-requests/spend-approval-line-decide'
import { useApprovalsFeedback } from '../../shared/hooks/use-approvals-feedback'
import { isApprovalRelatedKey } from '../../shared/approvals-query-keys'
import { getApprovalsError } from '../../shared/approvals-errors'
import { readSpendCrossCheck } from '../components/spend-cross-check-dialog'

export function useSpendDecision(onSingleSuccess?: () => void | Promise<void>) {
  const queryClient = useQueryClient()
  const feedback = useApprovalsFeedback([])
  const recover = () => queryClient.invalidateQueries({ predicate: (query) => isApprovalRelatedKey(query.queryKey) })
  const mutation = {
    onSuccess: async (response: unknown) => {
      await recover()
      await feedback.onSuccess(response)
    },
    onError: async (error: unknown) => {
      if (readSpendCrossCheck(error)) return
      if (getApprovalsError(error).key !== 'rateLimit') await recover()
      await feedback.onError(error)
    }
  }
  const single = useSpendApprovalDecide({
    mutation: {
      ...mutation,
      onSuccess: async (response) => {
        await onSingleSuccess?.()
        await mutation.onSuccess(response)
      }
    }
  })
  const group = useSpendApprovalLineDecide({ mutation })
  return { single, group, isPending: single.isPending || group.isPending }
}
