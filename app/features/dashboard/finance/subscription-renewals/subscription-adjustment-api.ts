import { isAxiosError } from 'axios'
import { useSubscriptionRenewalAdjustmentGet } from '~/shared/api/generated/operations/subscription-renewals'

export function errorStatus(error: unknown): number | undefined {
  return isAxiosError(error) ? error.response?.status : undefined
}

export function useSubscriptionAdjustment(subscriptionId: string | undefined) {
  return useSubscriptionRenewalAdjustmentGet(
    { subscriptionId: subscriptionId ?? '' },
    { query: { enabled: Boolean(subscriptionId), retry: false } }
  )
}
