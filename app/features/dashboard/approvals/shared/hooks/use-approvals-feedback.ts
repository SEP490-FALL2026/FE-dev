import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { localizedErrorMessage, localizedSuccessMessage } from '~/shared/api/localized-messages'
import { getMeGetQueryOptions } from '~/shared/api/generated/operations/me/me-get'
import { getApprovalsError } from '../approvals-errors'
import { recordApprovalsRetry } from './use-approvals-retry'
import { requestContractErrorKey } from '~/entities/request/request-contract-errors'

export function useApprovalsFeedback(queryKeys: readonly QueryKey[], onSuccess?: () => void) {
  const queryClient = useQueryClient()
  const { t: translate } = useTranslation('approvals')
  const { t: flow } = useTranslation('requestFlow')
  const invalidate = () => Promise.all(queryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
  return {
    onSuccess: async (result?: unknown) => {
      await invalidate()
      toast.success(localizedSuccessMessage(result) ?? translate('saved'), { id: 'approvals-write' })
      onSuccess?.()
    },
    onError: async (error: unknown) => {
      recordApprovalsRetry(queryClient, error)
      const failure = getApprovalsError(error)
      // A conflict may mean a fresh budget check changed the route even though no decision was saved.
      if (failure.key !== 'rateLimit') await invalidate()
      if (failure.key === 'forbidden') {
        await queryClient.fetchQuery({ ...getMeGetQueryOptions(), staleTime: 0, retry: false }).catch(() => undefined)
      }
      const contractKey =
        failure.key === 'recheckedHead' || failure.key === 'recheckedRequester'
          ? undefined
          : requestContractErrorKey(error)
      toast.error(
        (failure.ambiguous ? undefined : localizedErrorMessage(error)) ??
          (contractKey ? flow(contractKey) : translate(`errors.${failure.ambiguous ? 'ambiguous' : failure.key}`)),
        {
          id: 'approvals-write'
        }
      )
    }
  }
}
