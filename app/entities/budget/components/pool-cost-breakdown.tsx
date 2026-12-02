import { useTranslation } from 'react-i18next'
import type { SeatMonthChargesResponseDtoDataPoolLinesItem } from '~/shared/api/generated/model/seat-month-charges'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'

type PoolCosts = Pick<
  SeatMonthChargesResponseDtoDataPoolLinesItem,
  'idleCost' | 'invoiceVariance' | 'invoiceVarianceInReview' | 'deviceLotPurchases' | 'replacementKeys'
> &
  Partial<Pick<SeatMonthChargesResponseDtoDataPoolLinesItem, 'idleCostByLabel' | 'flags'>>

const IDLE_SIMPLE_LABELS = ['missedAdjustment', 'reducible'] as const
const POOL_FLAGS = ['NO_PRICE', 'NO_QUANTITY'] as const

/** Render backend cost categories without subtracting money or treating unavailable costs as zero. */
export function PoolCostBreakdown({ pool }: { pool: PoolCosts }) {
  const { t: translate, i18n } = useTranslation('common')
  const { t: translateReview } = useTranslation('financeReview')
  const activeFlags = POOL_FLAGS.filter((flag) => pool.flags?.[flag])
  const idleByLabel = pool.idleCostByLabel

  return (
    <div className='space-y-3'>
      {activeFlags.length > 0 && (
        <div role='status' className='flex flex-wrap gap-2'>
          {activeFlags.map((flag) => (
            <span
              key={flag}
              className='inline-flex items-center rounded-md bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning-ink ring-1 ring-warning/30 ring-inset'
            >
              {translateReview(`seats.poolFlags.${flag}`)}
            </span>
          ))}
        </div>
      )}
      <dl className='grid gap-4 text-sm sm:grid-cols-2'>
        {(['idleCost', 'invoiceVariance', 'deviceLotPurchases', 'replacementKeys'] as const).map((category) => (
          <div key={category}>
            <dt className='text-right text-xs text-muted-foreground'>{translate(`budgetCosts.${category}`)}</dt>
            <dd className='mt-1 text-right font-mono tabular-nums'>
              {pool[category]
                ? (formatDecimalMoney(pool[category], i18n.language) ?? translate('budgetCosts.unavailable'))
                : translate('budgetCosts.unavailable')}
            </dd>
            {category === 'idleCost' && idleByLabel && (
              <dl className='mt-2 space-y-1 border-t border-border/50 pt-2 text-xs'>
                {IDLE_SIMPLE_LABELS.map((label) => (
                  <div key={label} className='flex items-center justify-between gap-2'>
                    <dt className='text-muted-foreground'>{translateReview(`seats.idleByLabel.${label}`)}</dt>
                    <dd className='font-mono tabular-nums'>
                      {formatDecimalMoney(idleByLabel[label], i18n.language) ?? translate('budgetCosts.unavailable')}
                    </dd>
                  </div>
                ))}
                {Object.entries(idleByLabel.lockedUntil).map(([date, amount]) => (
                  <div key={date} className='flex items-center justify-between gap-2'>
                    <dt className='text-muted-foreground'>
                      {translateReview('seats.idleByLabel.lockedUntil')} ({date})
                    </dt>
                    <dd className='font-mono tabular-nums'>
                      {formatDecimalMoney(amount, i18n.language) ?? translate('budgetCosts.unavailable')}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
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
    </div>
  )
}
