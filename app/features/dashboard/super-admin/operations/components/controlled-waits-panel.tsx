import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useControlledWaitList } from '~/shared/api/generated/operations/controlled-waits/controlled-wait-list'
import { AdminQueryState, AdminEmpty } from '../../shared/components/admin-query-state'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { AdminSectionTitle } from '../../shared/components/admin-page-header'
import { adminButtonClass } from '../../shared/components/admin-form'
import { useDashboardFormat } from '../../../dashboard-ui'
import { MonitoringFact, monitoringPanelClass } from './monitoring-presentation'

export function ControlledWaitsPanel() {
  const { t } = useTranslation('admin')
  const { formatDateTime } = useDashboardFormat()
  const [page, setPage] = useState(1)
  const query = useControlledWaitList({ page, pageSize: 20 })
  const label = (group: 'stepKinds' | 'waitingReasons' | 'configurationHints', value: string) => {
    const labels = t(`operations.${group}`, { returnObjects: true }) as Record<string, string>
    const text = labels[value]
    return typeof text === 'string' ? text : t('unknown')
  }
  const items = query.data?.data?.items ?? []
  return (
    <section className={monitoringPanelClass}>
      <AdminSectionTitle title={t('operations.controlledWaits')} />
      <AdminQueryState query={query}>
        {!items.length && <AdminEmpty />}
        <ul className='divide-y divide-border/50'>
          {items.map((item) => {
            const hint = item.configurationHint
            const knownHint =
              hint &&
              ['CONFIGURE_SPENDING_APPROVER', 'ASSIGN_DEPARTMENT_HEAD', 'NAME_IT_ADMIN_IN_CHARGE'].includes(hint)
            const destination =
              hint === 'CONFIGURE_SPENDING_APPROVER'
                ? new URLSearchParams({ tab: 'accounts' })
                : new URLSearchParams({ tab: 'departments', departmentId: item.department.id })
            return (
              <li key={item.stepId} className='space-y-3 py-4'>
                <div className='flex flex-wrap justify-between gap-2'>
                  <h3 className='font-semibold'>{item.requester.fullName}</h3>
                  <span className='text-sm text-muted-foreground'>{item.department.name}</span>
                </div>
                <dl className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
                  <MonitoringFact label={t('operations.waitingSteps')}>
                    {label('stepKinds', item.stepKind)}
                  </MonitoringFact>
                  <MonitoringFact label={t('operations.waitingReason')}>
                    {label('waitingReasons', item.waitingReason)}
                  </MonitoringFact>
                  <MonitoringFact label={t('operations.since')}>
                    <time className='font-mono tabular-nums'>{formatDateTime(item.waitingSince)}</time>
                  </MonitoringFact>
                  <MonitoringFact label={t('operations.alertedAt')}>
                    {item.alertedAt ? (
                      <time className='font-mono tabular-nums'>{formatDateTime(item.alertedAt)}</time>
                    ) : (
                      t('none')
                    )}
                  </MonitoringFact>
                </dl>
                {knownHint && (
                  <div className='flex justify-end'>
                    <Link className={adminButtonClass} to={{ search: `?${destination}` }}>
                      {label('configurationHints', hint)}
                    </Link>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        <AdminPagination pagination={query.data?.data?.pagination} onPageChange={setPage} disabled={query.isFetching} />
      </AdminQueryState>
    </section>
  )
}
