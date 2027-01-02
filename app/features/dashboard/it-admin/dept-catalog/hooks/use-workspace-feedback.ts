import { getWorkspaceGetQueryKey, getWorkspaceListQueryKey } from '~/shared/api/generated/operations/workspaces'
import { getPlanListQueryKey } from '~/shared/api/generated/operations/plans/plan-list'
import { getSubscriptionListQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-list'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { useQueryClient } from '@tanstack/react-query'

export function useWorkspaceFeedback(id?: string, onSuccess?: () => void) {
  const queryClient = useQueryClient()
  const feedback = useItMutationFeedback(
    [
      getWorkspaceListQueryKey(),
      getPlanListQueryKey(),
      getSubscriptionListQueryKey(),
      ...(id ? [getWorkspaceGetQueryKey(id)] : [])
    ],
    onSuccess
  )
  const refreshRelated = () =>
    queryClient.invalidateQueries({
      predicate: (query) =>
        query.queryKey.some(
          (part) =>
            typeof part === 'string' &&
            /\/api\/v1\/(subscriptions|stock-summary|seat-ledger|notifications)(\/|$)/.test(part)
        )
    })
  return {
    ...feedback,
    onSuccess: async (result?: unknown) => {
      await refreshRelated()
      await feedback.onSuccess(result)
    },
    onError: async (error: unknown) => {
      await refreshRelated()
      await feedback.onError(error)
    }
  }
}
