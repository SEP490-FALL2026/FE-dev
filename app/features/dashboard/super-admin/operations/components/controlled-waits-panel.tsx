import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useControlledWaitList } from '~/shared/api/generated/operations/controlled-waits/controlled-wait-list'
import { AdminQueryState, AdminEmpty } from '../../shared/components/admin-query-state'
import { adminButtonClass } from '../../shared/components/admin-form'
import { useDashboardFormat } from '../../../dashboard-ui'
import { WorkspaceDataTable } from '~/shared/ui/workspace-data-table'
import { MonitoringPanel } from './monitoring-presentation'

export function ControlledWaitsPanel() {
  const { t: translate } = useTranslation('admin')
  const { formatDateTime } = useDashboardFormat()
  const [page, setPage] = useState(1)
  const query = useControlledWaitList({ page, pageSize: 20 })
  const label = (group: 'stepKinds' | 'waitingReasons' | 'configurationHints', value: string) => {
    const labels = translate(`operations.${group}`, { returnObjects: true }) as Record<string, string>
    const text = labels[value]
    return typeof text === 'string' ? text : translate('unknown')
  }
  const items = query.data?.data?.items ?? []
  return (
    <MonitoringPanel
      title={translate('operations.controlledWaits')}
      pagination={query.data?.data?.pagination}
      onPageChange={setPage}
      disabled={query.isFetching}
    >
      <AdminQueryState query={query}>
        <WorkspaceDataTable
          items={items}
          rowKey={(item) => item.stepId}
          label={translate('operations.controlledWaits')}
          emptyState={<AdminEmpty />}
          columns={[
            {
              key: 'requester',
              label: translate('operations.requester'),
              render: (item) => (
                <>
                  <p className='line-clamp-2 font-semibold' title={item.requester.fullName}>
                    {item.requester.fullName}
                  </p>
                  <p className='mt-1 line-clamp-2 text-xs text-muted-foreground' title={item.department.name}>
                    {item.department.name}
                  </p>
                </>
              )
            },
            {
              key: 'step',
              label: translate('operations.stepAndReason'),
              render: (item) => (
                <>
                  <p className='font-medium'>{label('stepKinds', item.stepKind)}</p>
                  <p className='mt-1 text-xs text-warning-ink'>{label('waitingReasons', item.waitingReason)}</p>
                </>
              )
            },
            {
              key: 'waitingSince',
              label: translate('operations.since'),
              align: 'right',
              render: (item) => <time dateTime={item.waitingSince}>{formatDateTime(item.waitingSince)}</time>
            },
            {
              key: 'alertedAt',
              label: translate('operations.alertedAt'),
              align: 'right',
              render: (item) =>
                item.alertedAt ? (
                  <time dateTime={item.alertedAt}>{formatDateTime(item.alertedAt)}</time>
                ) : (
                  translate('none')
                )
            }
          ]}
          actionLabel={translate('actions')}
          actionHeader={translate('actions')}
          renderAction={(item) => {
            const hint = item.configurationHint
            if (
              !hint ||
              !['CONFIGURE_SPENDING_APPROVER', 'ASSIGN_DEPARTMENT_HEAD', 'NAME_IT_ADMIN_IN_CHARGE'].includes(hint)
            )
              return null
            const destination =
              hint === 'CONFIGURE_SPENDING_APPROVER'
                ? new URLSearchParams({ tab: 'personnel', role: 'SPENDING_APPROVER' })
                : new URLSearchParams({ tab: 'departments', departmentId: item.department.id })
            return (
              <Link className={`${adminButtonClass} max-w-full text-center`} to={{ search: destination.toString() }}>
                {label('configurationHints', hint)}
              </Link>
            )
          }}
        />
      </AdminQueryState>
    </MonitoringPanel>
  )
}
