import { useTranslation } from 'react-i18next'
import { useOperatingParameterHistory } from '~/shared/api/generated/operations/operating-parameters'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { FinanceQueryState } from '../../shared/components/finance-ui'

export function ParameterHistory({ parameterKey }: { parameterKey: string }) {
  const { t: translate } = useTranslation('financeReview')
  const { formatDateTime } = useWorkspaceFormat()
  const history = useOperatingParameterHistory(parameterKey)
  return (
    <section aria-label={translate('parameters.history')} className='space-y-2'>
      <h3 className='text-sm font-semibold'>{translate('parameters.history')}</h3>
      <FinanceQueryState query={history} skeleton='lines' skeletonRows={3}>
        {history.data?.data?.items.length ? (
          <ul className='divide-y divide-border/40 rounded-md border border-border/70 text-sm'>
            {history.data.data.items.map((entry) => (
              <li key={entry.from} className='space-y-3 p-3'>
                <dl className='grid gap-3 sm:grid-cols-2'>
                  <div className='min-w-0'>
                    <dt className='text-xs text-muted-foreground'>{translate('parameters.value')}</dt>
                    <dd className='text-right font-mono tabular-nums'>{String(entry.value)}</dd>
                  </div>
                  <div className='min-w-0'>
                    <dt className='text-xs text-muted-foreground'>{translate('parameters.changedAt')}</dt>
                    <dd className='text-right font-mono text-xs tabular-nums'>
                      {formatDateTime(entry.from)}
                      <span className='block text-muted-foreground'>
                        {entry.until
                          ? translate('parameters.until', { date: formatDateTime(entry.until) })
                          : translate('parameters.current')}
                      </span>
                    </dd>
                  </div>
                  <div className='min-w-0 sm:col-span-2'>
                    <dt className='text-xs text-muted-foreground'>{translate('parameters.changedBy')}</dt>
                    <dd
                      className='truncate text-right font-mono text-xs tabular-nums'
                      title={entry.changedByAppUserId ?? undefined}
                    >
                      {entry.changedByAppUserId ?? translate('parameters.notRecorded')}
                    </dd>
                  </div>
                  <div className='min-w-0 sm:col-span-2'>
                    <dt className='text-xs text-muted-foreground'>{translate('parameters.reason')}</dt>
                    <dd className='whitespace-pre-wrap [overflow-wrap:anywhere]'>
                      {entry.reason ?? translate('parameters.notRecorded')}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          <p className='text-sm text-muted-foreground'>{translate('parameters.historyEmpty')}</p>
        )}
        {history.data?.data?.hasMore && (
          <p className='text-xs text-muted-foreground'>{translate('parameters.historyMore')}</p>
        )}
      </FinanceQueryState>
    </section>
  )
}
