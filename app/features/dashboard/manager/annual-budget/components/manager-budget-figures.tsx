import { useTranslation } from 'react-i18next'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { ManagerMoney, ManagerQueryState, ManagerSection } from '../../shared/components/manager-api-ui'
import { useManagerBudgetFigures } from '../hooks/use-manager-budget-figures'
import { ManagerBudgetLabel } from './manager-budget-label'

export function ManagerBudgetFigures({ year, costCenterId }: { year: number; costCenterId: string }) {
  const { t: translate } = useTranslation('manager')
  const { formatDate, formatNumber } = useWorkspaceFormat()
  const query = useManagerBudgetFigures(year, costCenterId)
  const data = !query.isError ? query.data : null
  const line = data?.line
  if (year > 2100) return <p className='text-sm text-muted-foreground'>{translate('budgetReviewV2.yearUnavailable')}</p>
  return (
    <ManagerSection
      title={translate('budgetReviewV2.currentTitle')}
      description={translate('budgetReviewV2.currentHint')}
    >
      <ManagerQueryState query={query} empty={!line} emptyTitle={translate('budgetReviewV2.noFigures')} />
      {line && data && (
        <>
          <div className='flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4 text-sm'>
            <ManagerBudgetLabel group='lights' value={line.light} />
            <p className='text-right text-muted-foreground tabular-nums'>
              {translate('budgetReviewV2.asOf', { date: formatDate(data.asOf), month: formatNumber(data.asOfMonth) })}
            </p>
          </div>
          <dl className='grid grid-cols-1 gap-x-8 text-sm sm:grid-cols-2 xl:grid-cols-4'>
            {(['base', 'reserve', 'spent', 'committed', 'pendingSpend', 'remaining', 'forecast'] as const).map(
              (key) => (
                <div key={key} className='min-w-0 border-b border-border/50 py-4'>
                  <dt className='text-right text-xs text-muted-foreground'>
                    {translate(`budgetReviewV2.figures.${key}`)}
                  </dt>
                  <dd
                    className={`mt-2 text-right font-mono tabular-nums ${key === 'remaining' || key === 'forecast' ? 'text-base font-semibold' : 'font-medium'}`}
                  >
                    <ManagerMoney money={line[key]} />
                  </dd>
                </div>
              )
            )}
            <div className='min-w-0 border-b border-border/50 py-4'>
              <dt className='text-right text-xs text-muted-foreground'>{translate('budgetWorkspace.pace')}</dt>
              <dd className='mt-2 text-right font-mono font-medium tabular-nums'>
                {line.pacePercent === null ? '—' : `${formatNumber(Number(line.pacePercent))} %`}
              </dd>
            </div>
          </dl>
        </>
      )}
    </ManagerSection>
  )
}
