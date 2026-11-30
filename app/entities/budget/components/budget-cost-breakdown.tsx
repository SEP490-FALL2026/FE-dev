import { useTranslation } from 'react-i18next'
import type { BudgetSummaryResponseDtoData } from '~/shared/api/generated/model/budgets'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'
import { PoolCostBreakdown } from './pool-cost-breakdown'

type Summary = NonNullable<BudgetSummaryResponseDtoData>

/** Supplement the existing budget figures with the server's cost categories. */
export function BudgetCostBreakdown({ summary }: { summary: Summary }) {
  const { t: translate, i18n } = useTranslation('common')
  const pool = summary.sharedPoolLines
  return (
    <div className='space-y-4 rounded-lg border border-border/70 bg-surface-subtle p-4'>
      <dl className='grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3'>
        {Object.entries(summary.totals).map(([currency, total]) => (
          <div key={currency}>
            <dt className='text-right text-xs text-muted-foreground'>{translate('budgetCosts.runningUncommitted')}</dt>
            <dd className='text-right font-mono tabular-nums'>
              {formatDecimalMoney(total.runningUncommitted, i18n.language) ?? translate('budgetCosts.unavailable')}
            </dd>
            {total.noPriceRightCount > 0 && (
              <p className='text-xs text-muted-foreground'>
                {translate('budgetCosts.noPriceRights', { count: total.noPriceRightCount })}
              </p>
            )}
          </div>
        ))}
      </dl>
      {pool && <PoolCostBreakdown pool={pool} />}
    </div>
  )
}
