import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Boxes, Layers } from 'lucide-react'
import { useEmployeeRightsPage } from '../hooks/use-employee-rights-page'
import { useDashboardFormat } from '../../../dashboard-ui'
import { EmployeeDataTable } from '../../shared/components/employee-data-table'
import {
  EmployeeField,
  EmployeeButton,
  EmployeePagination,
  EmployeeQueryState,
  EmployeeSection
} from '../../shared/components/employee-api-ui'
import { EmployeeToolbar } from '../../shared/components/employee-layout'
import { EmployeeSelect } from '../../shared/components/employee-select'
import { useEmployeePage } from '../../shared/hooks/use-employee-page'
import { SOFTWARE_RIGHT_STATUS } from '../enums/software-right-status'
import { SOFTWARE_RIGHT_VIEW } from '../enums/software-right-view'
import { EmployeeSoftwareActions } from './employee-software-actions'
import type { EmployeeTabKey } from '../../enums'

const statusTone: Record<string, string> = {
  [SOFTWARE_RIGHT_STATUS.ACTIVE]: 'bg-success/10 text-success-ink',
  [SOFTWARE_RIGHT_STATUS.UPCOMING]: 'bg-primary-soft text-primary-ink',
  [SOFTWARE_RIGHT_STATUS.PROVISIONING]: 'bg-primary-soft text-primary-ink',
  [SOFTWARE_RIGHT_STATUS.EXPIRED]: 'bg-warning/10 text-warning-ink',
  [SOFTWARE_RIGHT_STATUS.REVOKING]: 'bg-warning/10 text-warning-ink',
  [SOFTWARE_RIGHT_STATUS.ENDING]: 'bg-warning/10 text-warning-ink',
  [SOFTWARE_RIGHT_STATUS.ENDED]: 'bg-surface-subtle text-muted-foreground'
}

export function EmployeeSoftwareRights({
  onSelectTab,
  canRequest = true
}: {
  canRequest?: boolean
  onSelectTab: (tab: EmployeeTabKey, params?: Record<string, string>) => void
}) {
  const { t: translate } = useTranslation('employee')
  const { formatDate } = useDashboardFormat()
  const [params, setParams] = useSearchParams()
  const paging = useEmployeePage('softwarePage')
  const view =
    Object.values(SOFTWARE_RIGHT_VIEW).find((option) => option === params.get('rightsView')) ??
    SOFTWARE_RIGHT_VIEW.current
  const planId = params.get('planId')
  const query = useEmployeeRightsPage({ view, page: paging.page, pageSize: paging.pageSize }, planId)
  const softwarePage = !query.isError ? query.data?.data : null
  const items = softwarePage?.items ?? []
  return (
    <EmployeeSection
      title={translate('accessLists.software')}
      icon={Layers}
      action={
        softwarePage && (
          <span className='font-mono text-xs text-muted-foreground tabular-nums'>
            {translate('softwareRights.total', { count: softwarePage.pagination.totalItems })}
          </span>
        )
      }
    >
      <EmployeeToolbar label={translate('ui.lists.filters')}>
        {planId && (
          <EmployeeButton
            onClick={() =>
              setParams((previous) => {
                const next = new URLSearchParams(previous)
                next.delete('planId')
                next.delete('softwarePage')
                return next
              })
            }
          >
            {translate('showAllRights')}
          </EmployeeButton>
        )}
        <div className='flex flex-wrap items-start justify-between gap-x-6 gap-y-2'>
          <div className='w-full sm:max-w-sm'>
            <EmployeeField label={translate('softwareRights.view')}>
              <EmployeeSelect
                value={view}
                placeholder={translate('ui.placeholders.rightsView')}
                options={Object.values(SOFTWARE_RIGHT_VIEW).map((option) => ({
                  value: option,
                  label: translate(`softwareRights.views.${option}`)
                }))}
                onChange={(value) =>
                  setParams((previous) => {
                    const next = new URLSearchParams(previous)
                    if (value) next.set('rightsView', value)
                    else next.delete('rightsView')
                    next.delete('softwarePage')
                    return next
                  })
                }
              />
            </EmployeeField>
          </div>
          {softwarePage && (
            <p className='text-sm text-muted-foreground sm:pt-9'>
              {translate('softwareRights.asOf', { date: formatDate(softwarePage.asOf) })}
            </p>
          )}
        </div>
        <p className='text-sm leading-relaxed text-muted-foreground'>
          {translate(view === SOFTWARE_RIGHT_VIEW.current ? 'softwareRights.currentHint' : 'softwareRights.endedHint')}
        </p>
      </EmployeeToolbar>
      {!!items.length && <EmployeeQueryState query={query} />}
      <EmployeeDataTable
        label={translate('accessLists.software')}
        items={items}
        rowKey={(item) => item.assignmentId}
        actionLabel={translate('redesign.actions')}
        renderAction={
          canRequest && view === SOFTWARE_RIGHT_VIEW.current
            ? (item) => <EmployeeSoftwareActions item={item} onSelectTab={onSelectTab} />
            : undefined
        }
        emptyState={
          <EmployeeQueryState
            query={query}
            empty={!items.length}
            emptyTitle={translate(
              view === SOFTWARE_RIGHT_VIEW.current ? 'softwareRights.empty' : 'softwareRights.emptyEnded'
            )}
            emptyDescription={translate('softwareRights.emptyHint')}
          />
        }
        columns={[
          {
            key: 'software',
            label: translate('redesign.application'),
            render: (item) => (
              <div className='flex min-w-0 items-center gap-3'>
                <span
                  aria-hidden='true'
                  className='grid size-9 shrink-0 place-items-center rounded-lg border border-primary/20 bg-primary-soft text-primary-ink'
                >
                  <Boxes strokeWidth={1.5} className='size-4' />
                </span>
                <div className='min-w-0'>
                  <p className='max-w-64 truncate font-medium text-foreground' title={item.application.name}>
                    {item.application.name}
                  </p>
                  <p className='mt-0.5 max-w-64 truncate text-xs text-muted-foreground' title={item.plan.name}>
                    {item.plan.name}
                  </p>
                </div>
              </div>
            )
          },
          {
            key: 'status',
            label: translate('state'),
            render: (item) => (
              <span
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium ${statusTone[item.status] ?? 'bg-surface-subtle text-muted-foreground'}`}
              >
                <span aria-hidden className='size-1.5 rounded-full bg-current' />
                {Object.values(SOFTWARE_RIGHT_STATUS).some((status) => status === item.status)
                  ? translate(`softwareRights.statuses.${item.status}`)
                  : translate('unknownStatus')}
              </span>
            )
          },
          {
            key: 'granted',
            label: translate('softwareRights.grantedOn'),
            align: 'right',
            render: (item) =>
              item.grantedOn ? (
                formatDate(item.grantedOn)
              ) : (
                <span className='font-sans text-xs text-muted-foreground'>
                  {translate('softwareRights.noGrantDate')}
                </span>
              )
          },
          {
            key: 'end',
            label: translate('softwareRights.validUntil'),
            align: 'right',
            render: (item) => {
              const endDate = item.validUntil ?? (view === SOFTWARE_RIGHT_VIEW.current ? item.expectedEndDate : null)
              return (
                <div>
                  {endDate ? (
                    item.validUntil ? (
                      formatDate(endDate)
                    ) : (
                      translate('softwareRights.estimatedEnd', { date: formatDate(endDate) })
                    )
                  ) : (
                    <span className='font-sans text-xs text-muted-foreground'>
                      {translate('softwareRights.noEndDate')}
                    </span>
                  )}
                  {item.expiringSoon && (
                    <p className='mt-1 font-sans text-xs text-warning-ink'>
                      {translate('softwareRights.expiringSoon')}
                    </p>
                  )}
                </div>
              )
            }
          }
        ]}
      />
      <EmployeePagination pagination={softwarePage?.pagination} onPage={paging.onPage} busy={query.isFetching} />
    </EmployeeSection>
  )
}
