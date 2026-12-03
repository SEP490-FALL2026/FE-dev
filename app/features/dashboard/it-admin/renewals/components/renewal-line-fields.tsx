import { useTranslation } from 'react-i18next'
import type { SubscriptionRenewalAdjustmentResponseDtoDataAdjustmentLinesItem as Line } from '~/shared/api/generated/model/subscription-renewals'
import { ItField, itInputClass } from '../../shared/components/it-form'
import { MoneyInput } from '~/shared/ui/money-input'
import { isOptionalMoneyAmount } from '~/shared/lib/money'
import { useState } from 'react'
import { itMoneyPattern } from '../../shared/components/it-money-pattern'

export function readRenewalLines(form: FormData, lines: Line[]) {
  const amounts = lines.map((line) => String(form.get(`lineAmount-${line.subscriptionLineId}`) ?? '').trim())
  if (amounts.some((amount) => !isOptionalMoneyAmount(amount) || (amount !== '' && !/^\d+$/.test(amount)))) return
  return lines.map((line, index) => {
    const quantity = form.get(`lineQuantity-${line.subscriptionLineId}`)
    const amount = amounts[index]
    return {
      subscriptionLineId: line.subscriptionLineId,
      quantity: quantity === null ? line.target : Number(quantity),
      ...(amount ? { monthlyUnitPrice: { amount, currency: 'VND' } } : {})
    }
  })
}

export function RenewalLineFields({ lines }: { lines: Line[] }) {
  const { t, i18n } = useTranslation('itRenewals')
  const [amounts, setAmounts] = useState<Record<string, string>>({})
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
            <MoneyInput
              inputMode='numeric'
              maxLength={13}
              pattern={itMoneyPattern(i18n.resolvedLanguage, false)}
              value={amounts[line.subscriptionLineId] ?? ''}
              onValueChange={(value) => setAmounts((previous) => ({ ...previous, [line.subscriptionLineId]: value }))}
              className={itInputClass}
            />
          </ItField>
          <input
            type='hidden'
            name={`lineAmount-${line.subscriptionLineId}`}
            value={amounts[line.subscriptionLineId] ?? ''}
          />
        </fieldset>
      ))}
    </div>
  )
}
