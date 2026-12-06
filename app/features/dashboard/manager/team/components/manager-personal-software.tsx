import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { useMeSoftwareRightList } from '~/shared/api/generated/operations/me/me-software-right-list'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import {
  ManagerButton,
  ManagerPagination,
  ManagerQueryState,
  ManagerSection
} from '../../shared/components/manager-api-ui'
import { ManagerDataTable } from '../../shared/components/manager-data-table'
import { useManagerPage } from '../../shared/hooks/use-manager-page'
import { PERSONAL_SOFTWARE_VIEW } from '../enums/personal-software-view'

/** Uses the self-service API so the holder can inspect a switch even after losing department scope. */
export function ManagerPersonalSoftware() {
  const { t: translate } = useTranslation('manager')
  const { formatDate } = useWorkspaceFormat()
  const [params, setParams] = useSearchParams()
  const paging = useManagerPage('personalSoftwarePage')
  const view =
    params.get('personalSoftwareView') === PERSONAL_SOFTWARE_VIEW.ended
      ? PERSONAL_SOFTWARE_VIEW.ended
      : PERSONAL_SOFTWARE_VIEW.current
  const query = useMeSoftwareRightList({ view, page: paging.page, pageSize: paging.pageSize })
  const data = !query.isError ? query.data?.data : null
  return (
    <ManagerSection title={translate('integration.personalSoftware')}>
      <div role='group' aria-label={translate('integration.personalSoftware')} className='flex flex-wrap gap-2'>
        {Object.values(PERSONAL_SOFTWARE_VIEW).map((value) => (
          <ManagerButton
            key={value}
            aria-pressed={view === value}
            onClick={() =>
              setParams((previous) => {
                const next = new URLSearchParams(previous)
                next.set('personalSoftwareView', value)
                next.delete('personalSoftwarePage')
                return next
              })
            }
          >
            {translate(`integration.personalSoftwareViews.${value}`)}
          </ManagerButton>
        ))}
      </div>
      <ManagerQueryState query={query} empty={!data?.items.length} />
      {data && (
        <ManagerDataTable
          label={translate('integration.personalSoftware')}
          items={data.items}
          rowKey={(item) => item.assignmentId}
          columns={[
            {
              key: 'application',
              label: translate('plan'),
              render: (item) => (
                <div className='min-w-0'>
                  <p className='max-w-64 truncate font-medium' title={item.application.name}>
                    {item.application.name}
                  </p>
                  <p className='max-w-64 truncate text-xs text-muted-foreground' title={item.plan.name}>
                    {item.plan.name}
                  </p>
                  {item.plan.id === params.get('planId') && (
                    <p className='text-xs text-primary-ink'>{translate('integration.switchRelatedPlan')}</p>
                  )}
                </div>
              )
            },
            {
              key: 'status',
              label: translate('status'),
              render: (item) =>
                translate(`integration.personalSoftwareStates.${item.status}`, {
                  defaultValue: translate('unknownStatus')
                })
            },
            {
              key: 'from',
              label: translate('since'),
              align: 'right',
              render: (item) => formatDate(item.effectiveFrom)
            },
            {
              key: 'until',
              label: translate('integration.validUntil'),
              align: 'right',
              render: (item) => (item.validUntil ? formatDate(item.validUntil) : translate('integration.noEndDate'))
            }
          ]}
        />
      )}
      <ManagerPagination pagination={data?.pagination} busy={query.isFetching} onPage={paging.onPage} />
    </ManagerSection>
  )
}
