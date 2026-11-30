import { useTranslation } from 'react-i18next'
import type { SubscriptionRenewalAdjustmentResponseDtoDataAdjustmentLinesItem as Line } from '~/shared/api/generated/model/subscription-renewals'
import { ItField, itInputClass } from '../../shared/components/it-form'

export function readRenewalLines(form: FormData, lines: Line[]) {
  return lines.map((line) => {
    const quantity = form.get(`lineQuantity-${line.subscriptionLineId}`)
    const amount = String(form.get(`lineAmount-${line.subscriptionLineId}`) ?? '').trim()
    return {
      subscriptionLineId: line.subscriptionLineId,
      quantity: quantity === null ? line.target : Number(quantity),
      ...(amount ? { monthlyUnitPrice: { amount, currency: 'VND' } } : {})
    }
  })
}

export function RenewalLineFields({ lines }: { lines: Line[] }) {
  const { t } = useTranslation('itRenewals')
  return (
    <div className='space-y-3 sm:col-span-2'>
      {lines.map((line) => (
        <fieldset
          key={line.subscriptionLineId}
          className='grid gap-3 rounded-md border border-border p-3 sm:grid-cols-2'
        >
          <legend className='px-1 text-sm font-medium'>{line.plan.name}</legend>
          <ItField label={t('purchasedQuantity')}>
            <input
              name={`lineQuantity-${line.subscriptionLineId}`}
              type='number'
              required
              min={0}
              max={1000000000}
              step={1}
              defaultValue={line.target}
              className={itInputClass}
            />
          </ItField>
          <ItField label={t('monthlyUnitPrice')} hint={t('linePriceOptional')}>
            <input
              name={`lineAmount-${line.subscriptionLineId}`}
              inputMode='decimal'
              pattern='[0-9]+([.][0-9]{1,2})?'
              className={itInputClass}
            />
          </ItField>
        </fieldset>
      ))}
    </div>
  )
}
