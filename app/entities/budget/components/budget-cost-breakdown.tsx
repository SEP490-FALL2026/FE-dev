import { useTranslation } from 'react-i18next'
import type { BudgetSummaryResponseDtoData } from '~/shared/api/generated/model/budgets'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'
import { PoolCostBreakdown } from './pool-cost-breakdown'

type Summary = NonNullable<BudgetSummaryResponseDtoData>

/** Supplement the existing budget figures with the server's cost categories. */
export function BudgetCostBreakdown({
  summary,
  layout = 'default',
  runningLabel
}: {
  summary: Summary
  layout?: 'default' | 'cards'
  runningLabel?: string
}) {
  const { t: translate, i18n } = useTranslation('common')
  const pool = summary.sharedPoolLines
  const cards = layout === 'cards'
  const totals = Object.entries(summary.totals)
  if (cards && totals.length === 0 && !pool) return null

  return (
    <div className={cards ? 'space-y-3' : 'space-y-4 rounded-lg border border-border/70 bg-surface-subtle p-4'}>
      {(!cards || totals.length > 0) && (
        <dl className={cards ? 'grid gap-3' : 'grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3'}>
          {totals.map(([currency, total]) => (
            <div
              key={currency}
              className={
                cards
                  ? 'grid min-w-0 items-baseline gap-1 rounded-lg border border-border/70 bg-surface p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,auto)] sm:gap-x-4'
                  : undefined
              }
            >
              <dt
                className={
                  cards ? 'text-sm font-medium text-muted-foreground' : 'text-right text-xs text-muted-foreground'
                }
              >
                {runningLabel ?? translate('budgetCosts.runningUncommitted')}
              </dt>
              <dd
                className={
                  cards
                    ? 'font-mono text-lg font-semibold tabular-nums [overflow-wrap:anywhere] sm:text-right'
                    : 'text-right font-mono tabular-nums'
                }
              >
                {formatDecimalMoney(total.runningUncommitted, i18n.language) ?? translate('budgetCosts.unavailable')}
              </dd>
              {total.noPriceRightCount > 0 && (
                <dd className={cards ? 'text-xs text-muted-foreground sm:col-span-2' : 'text-xs text-muted-foreground'}>
                  {translate('budgetCosts.noPriceRights', { count: total.noPriceRightCount })}
                </dd>
              )}
            </div>
          ))}
        </dl>
      )}
      {pool && <PoolCostBreakdown pool={pool} layout={cards ? 'cards' : 'grid'} />}
    </div>
  )
}
