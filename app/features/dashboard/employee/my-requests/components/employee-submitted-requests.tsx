import { useTranslation } from 'react-i18next'
import { TicketReference } from '~/entities/request/tickets/ticket-reference'
import { groupTicketRows } from '~/entities/request/tickets/group-ticket-rows'
import { useSearchParams } from 'react-router'
import { Boxes, Send } from 'lucide-react'
import { useMeAccessRequestList } from '~/shared/api/generated/operations/me/me-access-request-list'
import { useDashboardFormat } from '../../../dashboard-ui'
import { EmployeeDataTable } from '../../shared/components/employee-data-table'
import {
  EmployeeButton,
  EmployeeField,
  EmployeePagination,
  EmployeeQueryState,
  EmployeeSection,
  EmployeeStatus
} from '../../shared/components/employee-api-ui'
import { EmployeeSegmented, EmployeeToolbar } from '../../shared/components/employee-layout'
import { EmployeeSelect } from '../../shared/components/employee-select'
import { useEmployeePage } from '../../shared/hooks/use-employee-page'
import { REQUEST_LIST_STATE } from '../enums/request-list-state'
import { REQUEST_LIST_TYPE } from '../enums/request-list-type'
import { REQUEST_LIST_VIEW } from '../enums/request-list-view'
import { MeAccessRequestListInvolvement } from '~/shared/api/generated/model/me/meAccessRequestListInvolvement'

export function EmployeeSubmittedRequests({ onOpen }: { onOpen: (id: string) => void }) {
  const { t: translate } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  const { formatDateTime } = useDashboardFormat()
  const [params, setParams] = useSearchParams()
  const paging = useEmployeePage()
  const state = Object.values(REQUEST_LIST_STATE).find((value) => value === params.get('requestState'))
  const type = Object.values(REQUEST_LIST_TYPE).find((value) => value === params.get('requestType'))
  const view = Object.values(REQUEST_LIST_VIEW).find((value) => value === params.get('requestView'))
  const involvement =
    Object.values(MeAccessRequestListInvolvement).find((value) => value === params.get('involvement')) ??
    MeAccessRequestListInvolvement.ALL
  const requestsQuery = useMeAccessRequestList({
    involvement,
    page: paging.page,
    pageSize: paging.pageSize,
    ...(state ? { state } : {}),
    ...(type ? { type } : {}),
    ...(view ? { view } : {})
  })
  const requestsPage = !requestsQuery.isError ? requestsQuery.data?.data : null
  const items = groupTicketRows(requestsPage?.items ?? [])
  const filtered = ['requestState', 'requestType', 'requestView'].some((key) => params.has(key))
  const updateFilter = (key: string, value: string) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      if (value) next.set(key, value)
      else next.delete(key)
      next.delete('page')
      return next
    })
  return (
    <EmployeeSection
      title={translate('requestList.title')}
      icon={Send}
      action={
        requestsPage && (
          <span className='font-mono text-xs text-muted-foreground tabular-nums'>
            {translate('requestList.total', { count: requestsPage.pagination.totalItems })}
          </span>
        )
      }
    >
      <EmployeeToolbar label={translate('requestList.filters')}>
        <EmployeeSegmented
          label={flow('involvement')}
          value={involvement}
          options={Object.values(MeAccessRequestListInvolvement).map((value) => ({ value, label: flow(value) }))}
          onChange={(value) => updateFilter('involvement', value)}
        />
        <div className='grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(3,minmax(0,1fr))_auto]'>
          <EmployeeField label={translate('requestList.view')}>
            <EmployeeSelect
              value={view ?? ''}
              placeholder={translate('ui.placeholders.requestView')}
              onChange={(value) => updateFilter('requestView', value)}
              options={[
                { value: '', label: translate('requestList.all') },
                ...Object.values(REQUEST_LIST_VIEW).map((value) => ({
                  value,
                  label: translate(`requestList.views.${value}`)
                }))
              ]}
            />
          </EmployeeField>
          <EmployeeField label={translate('requestList.state')}>
            <EmployeeSelect
              value={state ?? ''}
              placeholder={translate('ui.placeholders.requestState')}
              onChange={(value) => updateFilter('requestState', value)}
              options={[
                { value: '', label: translate('requestList.allStates') },
                ...Object.values(REQUEST_LIST_STATE).map((value) => ({ value, label: translate(`statuses.${value}`) }))
              ]}
            />
          </EmployeeField>
          <EmployeeField label={translate('requestList.type')}>
            <EmployeeSelect
              value={type ?? ''}
              placeholder={translate('ui.placeholders.requestType')}
              onChange={(value) => updateFilter('requestType', value)}
              options={[
                { value: '', label: translate('requestList.allTypes') },
                ...Object.values(REQUEST_LIST_TYPE).map((value) => ({ value, label: translate(`statuses.${value}`) }))
              ]}
            />
          </EmployeeField>
          {filtered && (
            <div className='sm:pt-7'>
              <EmployeeButton
                onClick={() =>
                  setParams((previous) => {
                    const next = new URLSearchParams(previous)
                    for (const key of ['requestState', 'requestType', 'requestView', 'page']) next.delete(key)
                    return next
                  })
                }
              >
                {translate('requestList.clear')}
              </EmployeeButton>
            </div>
          )}
        </div>
      </EmployeeToolbar>
      {!!items.length && <EmployeeQueryState query={requestsQuery} />}
      <EmployeeDataTable
        label={translate('requestList.title')}
        items={items}
        rowKey={(item) => item.id}
        onOpen={(item) => onOpen(item.id)}
        emptyState={
          <EmployeeQueryState
            query={requestsQuery}
            empty={!items.length}
            emptyTitle={translate(filtered ? 'requestList.noMatches' : 'requestList.empty')}
            emptyDescription={translate(filtered ? 'requestList.noMatchesHint' : 'requestList.emptyHint')}
          />
        }
        columns={[
          {
            key: 'ticket',
            label: translate('requestDetail'),
            render: (item) => <TicketReference reference={item.ticketRef} />
          },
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
                  <p
                    className='max-w-64 truncate font-medium text-foreground'
                    title={item.plan?.applicationName ?? item.softwareName ?? ''}
                  >
                    {item.plan?.applicationName ?? item.softwareName ?? translate('requestDetail')}
                  </p>
                  {item.plan && (
                    <p className='mt-0.5 max-w-64 truncate text-xs text-muted-foreground' title={item.plan.planName}>
                      {item.plan.planName}
                    </p>
                  )}
                </div>
              </div>
            )
          },
          {
            key: 'beneficiary',
            label: translate('members'),
            render: (item) => (
              <div className='min-w-0'>
                <p className='max-w-56 truncate' title={item.beneficiary?.fullName}>
                  {item.beneficiary?.fullName ??
                    (item.type === REQUEST_LIST_TYPE.GROUP_GRANT
                      ? translate('requestList.groupMembers', { count: item.lineCount })
                      : translate('requestList.recipientInDetails'))}
                </p>
                <div className='mt-1'>
                  <EmployeeStatus value={item.type} />
                </div>
              </div>
            )
          },
          {
            key: 'state',
            label: translate('requestList.state'),
            render: (item) => (
              <div className='space-y-1'>
                <EmployeeStatus value={item.myLine?.state ?? item.state} />
                <p className='text-xs text-muted-foreground'>{flow(item.involvement)}</p>
                {item.myLine?.outcomeReason && (
                  <p className='max-w-60 text-xs whitespace-pre-wrap [overflow-wrap:anywhere]'>
                    {item.myLine.outcomeReason}
                  </p>
                )}
              </div>
            )
          },
          {
            key: 'submitted',
            label: translate('requestList.submittedAt'),
            align: 'right',
            render: (item) => formatDateTime(item.submittedAt)
          }
        ]}
      />
      <EmployeePagination
        pagination={requestsPage?.pagination}
        onPage={paging.onPage}
        busy={requestsQuery.isFetching}
      />
    </EmployeeSection>
  )
}
