import { useTranslation } from 'react-i18next'
import type { SeatMonthChargesResponseDtoDataPoolLinesItem } from '~/shared/api/generated/model/seat-month-charges'
import type { BudgetSummaryResponseDtoDataSharedPoolLines } from '~/shared/api/generated/model/budgets'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'

type PoolCosts = Pick<
  SeatMonthChargesResponseDtoDataPoolLinesItem,
  'idleCost' | 'invoiceVariance' | 'invoiceVarianceInReview' | 'deviceLotPurchases' | 'replacementKeys'
> &
  Partial<Pick<SeatMonthChargesResponseDtoDataPoolLinesItem, 'idleCostByLabel' | 'flags'>> &
  Partial<Pick<NonNullable<BudgetSummaryResponseDtoDataSharedPoolLines>, 'emergencySeat'>>

const POOL_COST_CATEGORIES = [
  'idleCost',
  'invoiceVariance',
  'deviceLotPurchases',
  'replacementKeys',
  'emergencySeat'
] as const
const IDLE_SIMPLE_LABELS = ['missedAdjustment', 'reducible'] as const
const POOL_FLAGS = ['NO_PRICE', 'NO_QUANTITY'] as const

/** Render backend cost categories without subtracting money or treating unavailable costs as zero. */
export function PoolCostBreakdown({ pool, layout = 'grid' }: { pool: PoolCosts; layout?: 'grid' | 'list' | 'cards' }) {
  const { t: translate, i18n } = useTranslation('common')
  const { t: translateReview } = useTranslation('financeReview')
  const activeFlags = POOL_FLAGS.filter((flag) => pool.flags?.[flag])
  const idleByLabel = pool.idleCostByLabel
  const isList = layout === 'list'
  const isCards = layout === 'cards'
  const rowsClass = {
    list: 'divide-y divide-border/60 rounded-xl border border-border/70 bg-surface text-sm',
    grid: 'grid gap-4 text-sm sm:grid-cols-2',
    cards: 'grid grid-cols-1 gap-3 @min-[25rem]:grid-cols-2 @min-[49rem]:grid-cols-4'
  } as const

  return (
    <div className={isCards ? '@container space-y-3' : 'space-y-3'}>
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
      <dl className={rowsClass[layout]}>
        {POOL_COST_CATEGORIES.filter(
          (category) => category !== 'emergencySeat' || pool.emergencySeat !== undefined
        ).map((category) => (
          <div
            key={category}
            className={
              isList
                ? 'grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 px-3 py-3 sm:px-4'
                : isCards
                  ? 'grid min-w-0 grid-rows-[subgrid] row-span-3 gap-y-1 rounded-lg border border-border/70 bg-surface p-4 shadow-sm'
                  : undefined
            }
          >
            <dt
              className={
                isList
                  ? 'font-medium [overflow-wrap:anywhere]'
                  : isCards
                    ? 'text-sm font-medium leading-snug text-muted-foreground'
                    : 'text-right text-xs text-muted-foreground'
              }
            >
              {translate(`budgetCosts.${category}`)}
            </dt>
            <dd
              className={
                isCards
                  ? 'font-mono text-lg leading-tight font-semibold tabular-nums [overflow-wrap:anywhere]'
                  : `text-right font-mono tabular-nums ${isList ? 'font-semibold' : 'mt-1'}`
              }
            >
              {pool[category]
                ? (formatDecimalMoney(pool[category], i18n.language) ?? translate('budgetCosts.unavailable'))
                : translate('budgetCosts.unavailable')}
            </dd>
            {category === 'idleCost' && idleByLabel && (
              <dd className={isList ? 'col-span-2' : undefined}>
                <dl
                  className={
                    isList
                      ? 'mt-2 space-y-2 rounded-lg bg-surface-subtle px-3 py-2 text-xs'
                      : 'mt-2 space-y-1 border-t border-border/50 pt-2 text-xs'
                  }
                >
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
              </dd>
            )}
            {category === 'invoiceVariance' && (
              <dd
                className={`text-xs text-muted-foreground ${isCards ? 'leading-relaxed' : isList ? 'col-span-2 mt-1' : 'mt-1 text-right'}`}
              >
                {translate('budgetCosts.inReview', {
                  amount:
                    formatDecimalMoney(pool.invoiceVarianceInReview, i18n.language) ??
                    translate('budgetCosts.unavailable')
                })}
              </dd>
            )}
          </div>
        ))}
      </dl>
    </div>
  )
}
