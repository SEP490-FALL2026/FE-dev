import { useTranslation } from 'react-i18next'
import type { BudgetSummaryResponseDtoData } from '~/shared/api/generated/model/budgets'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'

type Summary = NonNullable<BudgetSummaryResponseDtoData>

/** Supplement the existing budget figures with the server's cost categories. */
export function BudgetCostBreakdown({ summary }: { summary: Summary }) {
  const { t, i18n } = useTranslation('common')
  const pool = summary.sharedPoolLines
  return (
    <dl className='grid gap-3 rounded-lg border border-border/70 bg-surface-subtle p-4 text-sm sm:grid-cols-2 lg:grid-cols-3'>
      {Object.entries(summary.totals).map(([currency, total]) => (
        <div key={currency}>
          <dt className='text-xs text-muted-foreground'>{t('budgetCosts.runningUncommitted')}</dt>
          <dd className='font-mono tabular-nums'>{formatDecimalMoney(total.runningUncommitted, i18n.language)}</dd>
          {total.noPriceRightCount > 0 && (
            <p className='text-xs text-muted-foreground'>
              {t('budgetCosts.noPriceRights', { count: total.noPriceRightCount })}
            </p>
          )}
        </div>
      ))}
      {pool &&
        (['idleCost', 'invoiceVariance', 'deviceLotPurchases', 'replacementKeys'] as const).map((key) => (
          <div key={key}>
            <dt className='text-xs text-muted-foreground'>{t(`budgetCosts.${key}`)}</dt>
            <dd className='font-mono tabular-nums'>{formatDecimalMoney(pool[key], i18n.language)}</dd>
            {key === 'invoiceVariance' && (
              <p className='text-xs text-muted-foreground'>
                {t('budgetCosts.inReview', {
                  amount:
                    formatDecimalMoney(pool.invoiceVarianceInReview, i18n.language) ??
                    pool.invoiceVarianceInReview.amount
                })}
              </p>
            )}
          </div>
        ))}
    </dl>
  )
}
