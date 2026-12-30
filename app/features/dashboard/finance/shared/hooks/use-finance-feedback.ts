import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { localizedErrorMessage, localizedSuccessMessage } from '~/shared/api/localized-messages'
import { getMeGetQueryOptions } from '~/shared/api/generated/operations/me/me-get'
import { getFinanceError, getFinanceErrorDecimal, type FinanceErrorKey } from '../finance-errors'
import { formatMoney } from '../finance-money'
import { recordFinanceRetry } from './use-finance-retry'

const detailFields: Partial<Record<FinanceErrorKey, readonly [string, `errors.${FinanceErrorKey}`]>> = {
  cycleReserveOverShareCap: ['capPercent', 'errors.reserveCapDetail'],
  cycleReserveOverAllocation: ['available', 'errors.reserveAllocationDetail'],
  adjustmentOverPoolRemaining: ['poolRemaining', 'errors.poolRemainingDetail'],
  belowCarriedOver: ['shortfallMinor', 'errors.carriedOverShortfallDetail'],
  belowCarriedOverWithPending: ['shortfallMinor', 'errors.carriedOverShortfallDetail']
}

export function useFinanceFeedback(queryKeys: readonly QueryKey[], onSuccess?: () => void) {
  const queryClient = useQueryClient()
  const { t: translate, i18n } = useTranslation('finance')
  const invalidate = () => Promise.all(queryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
  return {
    onSuccess: async (result?: unknown) => {
      await invalidate()
      toast.success(localizedSuccessMessage(result) ?? translate('saved'), { id: 'finance-write' })
      onSuccess?.()
    },
    onError: async (error: unknown) => {
      recordFinanceRetry(queryClient, error)
      const failure = getFinanceError(error)
      if (failure.key !== 'rateLimit') await invalidate()
      if (failure.key === 'forbidden') {
        await queryClient.fetchQuery({ ...getMeGetQueryOptions(), staleTime: 0, retry: false }).catch(() => undefined)
      }
      const message =
        (failure.ambiguous ? undefined : localizedErrorMessage(error)) ??
        translate(`errors.${failure.ambiguous ? 'ambiguous' : failure.key}`)
      const detail = detailFields[failure.key]
      const value = detail ? getFinanceErrorDecimal(error, detail[0]) : undefined
      const description =
        detail && value !== undefined
          ? translate(detail[1], {
              value: detail[0] === 'capPercent' ? value : formatMoney({ amount: value, currency: 'VND' }, i18n.language)
            })
          : undefined
      toast.error(message, { id: 'finance-write', description })
    }
  }
}
