import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MoneyInput } from '~/shared/ui/money-input'
import { itMoneyPattern } from '../../shared/components/it-money-pattern'
import type { SubscriptionResponseDtoData } from '~/shared/api/generated/model/subscriptions'
import { ItField, itInputClass } from '../../shared/components/it-form'

export function SubscriptionExtraFields({
  subscription,
  minimal = false,
  onDirty
}: {
  subscription?: NonNullable<SubscriptionResponseDtoData>
  allowPrimary: boolean
  minimal?: boolean
  onDirty: () => void
}) {
  const { t, i18n } = useTranslation('itCatalog')
  const [originalAmount, setOriginalAmount] = useState(subscription?.originalPrice?.amount ?? '')
  const pricePattern = itMoneyPattern(i18n.resolvedLanguage)
  if (minimal) return null
  return (
    <fieldset className='grid gap-4 sm:grid-cols-2' onChange={onDirty}>
      {!minimal && <legend className='mb-3 font-semibold'>{t('subscriptionExtra.title')}</legend>}
      {!minimal && (
        <>
          <input type='hidden' name='originalAmount' value={originalAmount} />
          <ItField
            label={t('subscriptionExtra.originalAmount')}
            hint={t(subscription ? 'subscriptionExtra.originalHint' : 'subscriptionCreate.originalHint')}
          >
            <MoneyInput
              pattern={pricePattern}
              maxLength={40}
              value={originalAmount}
              onValueChange={setOriginalAmount}
              className={itInputClass}
            />
          </ItField>
          <ItField label={t('subscriptionExtra.originalCurrency')}>
            <input
              name='originalCurrency'
              required={!!originalAmount}
              defaultValue={subscription?.originalPrice?.currency ?? ''}
              pattern='[A-Za-z]{3}'
              maxLength={3}
              className={itInputClass}
            />
          </ItField>
          <ItField label={t('subscriptionExtra.minimum')} hint={t('subscriptionExtra.minimumHint')}>
            <input
              name='vendorMinimumSeats'
              type='number'
              min={1}
              max={1000000000}
              step={1}
              defaultValue={subscription?.vendorMinimumSeats ?? ''}
              className={itInputClass}
            />
          </ItField>
        </>
      )}
    </fieldset>
  )
}
