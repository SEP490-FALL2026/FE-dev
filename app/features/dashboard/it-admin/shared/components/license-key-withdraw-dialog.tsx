import { useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { KeyPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/license-keys'
import { licenseKeyWithdraw } from '~/shared/api/generated/operations/license-keys/license-key-withdraw'
import { getLicenseKeyListQueryKey } from '~/shared/api/generated/operations/license-keys/license-key-list'
import { getLicenseLotGetQueryKey, getLicenseLotListQueryKey } from '~/shared/api/generated/operations/license-lots'
import { getStockSummaryListQueryKey } from '~/shared/api/generated/operations/stock-summary/stock-summary-list'
import { getGrantQueueListQueryKey } from '~/shared/api/generated/operations/grant-queue/grant-queue-list'
import { getDeviceActivationListQueryKey } from '~/shared/api/generated/operations/devices/device-activation-list'
import { useAdminRetryDelay } from '~/shared/lib/use-retry-delay'
import { ItField, ItFormDialog, itInputClass } from './it-form'
import { useItMutationFeedback } from '../hooks/use-it-mutation-feedback'

export function LicenseKeyWithdrawDialog({
  licenseKey,
  eligible,
  licenseLotId = licenseKey.licenseLot?.id,
  onClose,
  onWithdrawn,
  onPendingChange
}: {
  licenseKey: KeyPageResponseDtoDataItemsItem
  eligible: boolean
  licenseLotId?: string
  onClose: () => void
  onWithdrawn: () => void
  onPendingChange: (pending: boolean) => void
}) {
  const { t: translate } = useTranslation('itCatalog')
  const [reason, setReason] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const submitting = useRef(false)
  const retrySeconds = useAdminRetryDelay()
  const trimmedReason = reason.trim()
  const valid = eligible && confirmed && trimmedReason.length > 0 && trimmedReason.length <= 500
  const feedback = useItMutationFeedback(
    [
      getLicenseKeyListQueryKey(),
      getLicenseLotListQueryKey(),
      getStockSummaryListQueryKey(),
      getGrantQueueListQueryKey(),
      getDeviceActivationListQueryKey(),
      ...(licenseLotId ? [getLicenseLotGetQueryKey(licenseLotId)] : [])
    ],
    onClose
  )
  const mutation = useMutation({
    retry: false,
    mutationFn: () => licenseKeyWithdraw(licenseKey.id, { reason: trimmedReason }),
    onSuccess: async (result) => {
      onWithdrawn()
      await feedback.onSuccess(result)
    },
    onError: feedback.onError,
    onSettled: () => {
      submitting.current = false
      onPendingChange(false)
    }
  })

  return (
    <ItFormDialog
      title={translate('keyWithdrawal.title')}
      danger
      pending={mutation.isPending}
      submitLabel={translate('keyWithdrawal.submit')}
      submitDisabled={!valid}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || mutation.isPending || retrySeconds > 0 || submitting.current) return
        submitting.current = true
        onPendingChange(true)
        mutation.mutate()
      }}
    >
      <p className='break-all font-mono text-sm'>{licenseKey.masked}</p>
      <p className='text-sm text-danger'>{translate('keyWithdrawal.warning')}</p>
      <ItField label={translate('keyWithdrawal.reason')} hint={translate('keyWithdrawal.reasonHint')}>
        <textarea
          required
          maxLength={500}
          className={itInputClass}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </ItField>
      <label className='flex items-start gap-2 text-sm'>
        <input
          type='checkbox'
          required
          className='mt-0.5 size-4 accent-danger'
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
        />
        <span>{translate('keyWithdrawal.confirm')}</span>
      </label>
    </ItFormDialog>
  )
}
