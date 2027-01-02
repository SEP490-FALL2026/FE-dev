import { ItDateInput } from '~/features/dashboard/it-admin/shared/components/it-date-input'
import { useTranslation } from 'react-i18next'
import type { SubscriptionResponseDtoData } from '~/shared/api/generated/model/subscriptions'
import { ItField, itInputClass } from '../../shared/components/it-form'

export function SubscriptionPeriodFields({
  subscription,
  onDirty
}: {
  subscription: NonNullable<SubscriptionResponseDtoData>
  onDirty: () => void
}) {
  const { t } = useTranslation('itCatalog')
  const { t: inventory } = useTranslation('itInventory')
  return (
    <fieldset className='grid gap-4 sm:grid-cols-2' onChange={onDirty}>
      {(['endDate', 'renewalDate'] as const).map((key) => (
        <ItField key={key} label={t(key)}>
          <ItDateInput name={key} defaultValue={subscription[key] ?? ''} className={itInputClass} />
        </ItField>
      ))}
      <ItField label={t('deadline.declared')} hint={t('deadline.hint')}>
        <ItDateInput
          name='noticeDeadline'
          defaultValue={
            subscription.noticeDeadline?.source === 'DECLARED' ? (subscription.noticeDeadline.value ?? '') : ''
          }
          className={itInputClass}
        />
      </ItField>
      <ItField label={t('noticePeriodDays')}>
        <input
          type='number'
          name='noticePeriodDays'
          min={0}
          max={3650}
          step={1}
          defaultValue={subscription.noticePeriodDays ?? ''}
          className={itInputClass}
        />
      </ItField>
      <ItField label={inventory('minimumTotal')}>
        <input
          type='number'
          name='minimumSeatsTotal'
          min={1}
          max={1000000000}
          step={1}
          defaultValue={subscription.minimumSeatsTotal ?? ''}
          className={itInputClass}
        />
      </ItField>
      {(['autoRenew', 'allowsMidTermReduction', 'invoicedLater'] as const).map((key) => (
        <label key={key} className='flex min-h-11 items-center gap-2 text-sm'>
          <input type='hidden' name={`${key}Present`} value='1' />
          <input name={key} type='checkbox' defaultChecked={subscription[key]} />
          {key === 'invoicedLater' ? inventory('invoiceLater') : t(key)}
        </label>
      ))}
    </fieldset>
  )
}
