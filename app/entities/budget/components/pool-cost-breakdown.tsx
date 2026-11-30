import { useTranslation } from 'react-i18next'
import type { SeatMonthChargesResponseDtoDataPoolLinesItem } from '~/shared/api/generated/model/seat-month-charges'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'

type PoolCosts = Pick<
  SeatMonthChargesResponseDtoDataPoolLinesItem,
  'idleCost' | 'invoiceVariance' | 'invoiceVarianceInReview' | 'deviceLotPurchases' | 'replacementKeys'
>

/** Render backend cost categories without subtracting money or treating unavailable costs as zero. */
export function PoolCostBreakdown({ pool }: { pool: PoolCosts }) {
  const { t: translate, i18n } = useTranslation('common')
  return (
    <dl className='grid gap-4 text-sm sm:grid-cols-2'>
      {(['idleCost', 'invoiceVariance', 'deviceLotPurchases', 'replacementKeys'] as const).map((category) => (
        <div key={category}>
          <dt className='text-right text-xs text-muted-foreground'>{translate(`budgetCosts.${category}`)}</dt>
          <dd className='mt-1 text-right font-mono tabular-nums'>
            {pool[category]
              ? (formatDecimalMoney(pool[category], i18n.language) ?? translate('budgetCosts.unavailable'))
              : translate('budgetCosts.unavailable')}
          </dd>
          {category === 'invoiceVariance' && (
            <p className='mt-1 text-right text-xs text-muted-foreground'>
              {translate('budgetCosts.inReview', {
                amount:
                  formatDecimalMoney(pool.invoiceVarianceInReview, i18n.language) ??
                  translate('budgetCosts.unavailable')
              })}
            </p>
          )}
        </div>
      ))}
    </dl>
  )
}
