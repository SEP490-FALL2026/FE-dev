import { useTranslation } from 'react-i18next'
import { useAssignmentExpiryReminderList } from '~/shared/api/generated/operations/assignment-expiry/assignment-expiry-reminder-list'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { ManagerPagination, ManagerQueryState, ManagerSection } from '../../shared/components/manager-api-ui'
import { ManagerDataTable } from '../../shared/components/manager-data-table'
import { useManagerPage } from '../../shared/hooks/use-manager-page'
import { REMINDER_AUDIENCE, REMINDER_SCOPE } from '../enums/expiry-reminder'

export function ManagerExpiryReminders() {
  const { t: translate } = useTranslation('manager')
  const { formatDate } = useWorkspaceFormat()
  const paging = useManagerPage()
  const query = useAssignmentExpiryReminderList({
    scope: REMINDER_SCOPE.mine,
    audience: REMINDER_AUDIENCE.HEAD,
    page: paging.page,
    pageSize: paging.pageSize
  })
  const data = !query.isError ? query.data?.data : null
  return (
    <ManagerSection title={translate('integration.expiry')} description={translate('integration.expiryHint')}>
      <ManagerQueryState query={query} empty={!data?.items.length} emptyTitle={translate('integration.noExpiry')} />
      {!!data?.items.length && (
        <ManagerDataTable
          label={translate('integration.expiry')}
          items={data.items}
          rowKey={(item) => item.id}
          columns={[
            {
              key: 'holder',
              label: translate('employee'),
              render: ({ holder }) => (
                <div>
                  <p className='max-w-60 truncate font-medium' title={holder.fullName}>
                    {holder.fullName}
                  </p>
                  <p className='text-xs text-muted-foreground'>{holder.employeeCode}</p>
                </div>
              )
            },
            {
              key: 'plan',
              label: translate('application'),
              render: ({ plan }) => (
                <div>
                  <p className='max-w-60 truncate' title={plan.applicationName}>
                    {plan.applicationName}
                  </p>
                  <p className='max-w-60 truncate text-xs text-muted-foreground' title={plan.planName}>
                    {plan.planName}
                  </p>
                </div>
              )
            },
            {
              key: 'endDate',
              label: translate('integration.expiryDate'),
              align: 'right',
              render: (item) => formatDate(item.expectedEndDate)
            }
          ]}
        />
      )}
      <ManagerPagination pagination={data?.pagination} busy={query.isFetching} onPage={paging.onPage} />
    </ManagerSection>
  )
}
