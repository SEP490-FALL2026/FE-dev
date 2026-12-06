import { useTranslation } from 'react-i18next'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { useDepartmentAccessRequestList } from '~/shared/api/generated/operations/access-requests/department-access-request-list'
import { useManagerPage } from '../../shared/hooks/use-manager-page'
import { ManagerDataTable } from '../../shared/components/manager-data-table'
import {
  ManagerPagination,
  ManagerQueryState,
  ManagerSection,
  ManagerStatus
} from '../../shared/components/manager-api-ui'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { useQueries } from '@tanstack/react-query'
import { getAccessRequestGetQueryOptions } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { collectTicketRows } from '~/entities/request/tickets/group-ticket-rows'
import { useSearchParams } from 'react-router'

export function ManagerDepartmentRequests({ ended, onOpen }: { ended?: boolean; onOpen: (id: string) => void }) {
  const { t } = useTranslation('requestFlow')
  const { t: manager } = useTranslation('manager')
  const { t: employee } = useTranslation('employee')
  const { formatDateTime } = useWorkspaceFormat()
  const me = useMeGet()
  const departmentId = me.data?.data?.managerScope?.departmentId ?? ''
  const paging = useManagerPage('departmentRequestPage', 10)
  const query = useDepartmentAccessRequestList(
    departmentId,
    { page: paging.page, pageSize: paging.pageSize, view: ended ? 'ended' : 'open' },
    { query: { enabled: !!departmentId } }
  )
  const items = !query.isError ? (query.data?.data?.items ?? []) : []
  const [, setParams] = useSearchParams()
  const details = useQueries({ queries: items.map((item) => getAccessRequestGetQueryOptions(item.id)) })
  const incompleteDetail = details.find((detail) => detail.isPending || detail.isError)
  const rows = collectTicketRows(
    items.map((item, index) => {
      const data = details[index]?.data?.data
      const request = data && 'request' in data ? data.request : undefined
      return { ...item, ticketRef: request?.id === item.id ? request.ticketRef : null }
    })
  )
  return (
    <ManagerSection title={t('departmentRequests')}>
      <ManagerQueryState query={me} />
      {departmentId && (
        <>
          <ManagerQueryState query={query} empty={!items.length} />
          {incompleteDetail && <ManagerQueryState query={incompleteDetail} syncPermissions={false} />}
          {!incompleteDetail && (
            <ManagerDataTable
              items={rows}
              rowKey={(group) => group[0].ticketRef?.id ?? group[0].id}
              label={t('departmentRequests')}
              onOpen={(group) => {
                const ticketId = group[0].ticketRef?.id
                if (ticketId)
                  setParams((previous) => {
                    const next = new URLSearchParams(previous)
                    next.set('ticketId', ticketId)
                    return next
                  })
                else onOpen(group[0].id)
              }}
              columns={[
                {
                  key: 'software',
                  label: manager('application'),
                  render: (group) => {
                    const names = group
                      .map((item) => item.plan?.applicationName ?? item.softwareName ?? manager('notReported'))
                      .join(', ')
                    return (
                      <span className='block max-w-60 truncate' title={names}>
                        {names}
                      </span>
                    )
                  }
                },
                {
                  key: 'requester',
                  label: manager('requestDetail.requester'),
                  render: ([item]) => (
                    <span className='block max-w-48 truncate' title={item.requester.fullName}>
                      {item.requester.fullName}
                    </span>
                  )
                },
                {
                  key: 'status',
                  label: manager('status'),
                  render: (group) => (
                    <div>
                      {group.every((item) => item.state === group[0].state) ? (
                        <ManagerStatus value={group[0].state} />
                      ) : (
                        <span className='text-xs text-muted-foreground'>{employee('requestBundle.mixedStates')}</span>
                      )}
                      {group.some((item) => item.awaitingMe) && (
                        <p className='mt-1 text-xs text-primary-ink'>{t('awaitingMe')}</p>
                      )}
                    </div>
                  )
                },
                {
                  key: 'submittedAt',
                  label: manager('requestDetail.submittedAt'),
                  align: 'right',
                  render: ([item]) => (
                    <span className='font-mono text-xs tabular-nums'>{formatDateTime(item.submittedAt)}</span>
                  )
                }
              ]}
            />
          )}
          <ManagerPagination
            pagination={query.isError ? undefined : query.data?.data?.pagination}
            onPage={paging.onPage}
            busy={query.isFetching}
            showSinglePage
          />
        </>
      )}
    </ManagerSection>
  )
}
