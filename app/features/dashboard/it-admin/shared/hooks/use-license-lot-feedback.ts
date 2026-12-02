import { getLicenseLotGetQueryKey, getLicenseLotListQueryKey } from '~/shared/api/generated/operations/license-lots'
import { getLicenseKeyListQueryKey } from '~/shared/api/generated/operations/license-keys/license-key-list'
import { getStockSummaryListQueryKey } from '~/shared/api/generated/operations/stock-summary/stock-summary-list'
import { getGrantQueueListQueryKey } from '~/shared/api/generated/operations/grant-queue/grant-queue-list'
import { getPurchaseInvoiceListQueryKey } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-list'
import { useItMutationFeedback } from './use-it-mutation-feedback'

export function useLicenseLotFeedback(id?: string, onSuccess?: () => void) {
  return useItMutationFeedback(
    [
      getLicenseLotListQueryKey(),
      getLicenseKeyListQueryKey(),
      getStockSummaryListQueryKey(),
      getGrantQueueListQueryKey(),
      getPurchaseInvoiceListQueryKey(),
      ...(id ? [getLicenseLotGetQueryKey(id)] : [])
    ],
    onSuccess
  )
}
