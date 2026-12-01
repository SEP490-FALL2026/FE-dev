import { getWorkspaceGetQueryKey, getWorkspaceListQueryKey } from '~/shared/api/generated/operations/workspaces'
import { getPlanListQueryKey } from '~/shared/api/generated/operations/plans/plan-list'
import { getSubscriptionListQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-list'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'

export function useWorkspaceFeedback(id?: string, onSuccess?: () => void) {
  return useItMutationFeedback(
    [
      getWorkspaceListQueryKey(),
      getPlanListQueryKey(),
      getSubscriptionListQueryKey(),
      ...(id ? [getWorkspaceGetQueryKey(id)] : [])
    ],
    onSuccess
  )
}
