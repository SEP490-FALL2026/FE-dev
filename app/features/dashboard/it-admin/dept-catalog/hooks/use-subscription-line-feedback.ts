import { getItEvidenceQueryKey } from '../../shared/components/it-evidence-files'
import { getSubscriptionGetQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-get'
import { getSubscriptionListQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-list'
import { getSubscriptionSeatUsageQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-seat-usage'
import { getSubscriptionLineSeatChangeListQueryKey } from '~/shared/api/generated/operations/subscription-lines'
import { getStockSummaryListQueryKey } from '~/shared/api/generated/operations/stock-summary/stock-summary-list'
import { getGrantQueueListQueryKey } from '~/shared/api/generated/operations/grant-queue/grant-queue-list'
import { getProvisioningTaskListQueryKey } from '~/shared/api/generated/operations/provisioning-tasks'
import { getPurchaseInvoiceListQueryKey } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-list'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'

export function useSubscriptionLineFeedback(subscriptionId: string, lineId?: string, onSuccess?: () => void) {
  return useItMutationFeedback(
    [
      getSubscriptionGetQueryKey(subscriptionId),
      getSubscriptionListQueryKey(),
      getSubscriptionSeatUsageQueryKey(subscriptionId),
      getStockSummaryListQueryKey(),
      getGrantQueueListQueryKey(),
      getProvisioningTaskListQueryKey(),
      getPurchaseInvoiceListQueryKey(),
      ...(lineId
        ? [getSubscriptionLineSeatChangeListQueryKey(lineId), getItEvidenceQueryKey('SUBSCRIPTION_LINE', lineId)]
        : [])
    ],
    onSuccess
  )
}
