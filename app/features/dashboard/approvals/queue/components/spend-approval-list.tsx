import { useState } from 'react'
import { collectTicketRows } from '~/entities/request/tickets/group-ticket-rows'
import { sumDecimalMoney } from '~/shared/lib/sum-decimal-money'
import { useTranslation } from 'react-i18next'
import { useSpendApprovalList } from '~/shared/api/generated/operations/spend-approvals/spend-approval-list'
import { useDashboardFormat } from '../../../dashboard-ui'
import { ApprovalsQueryState } from '../../shared/components/approvals-query-state'
import { ApprovalsTable } from '../../shared/components/approvals-table'
import {
  ApprovalsPagination,
  ApprovalsSearch,
  ApprovalsStatus,
  ApprovalsToolbar
} from '../../shared/components/approvals-ui'
import { formatMoney } from '../../shared/approvals-money'
import { BUDGET_CHECK_OUTCOME } from '../enums/budget-check-outcome'
import { SPEND_ROUTING_MODE } from '../enums/spend-routing-mode'
import { PrimaryWithDetail } from './primary-with-detail'

const flagTones = {
  neutral: 'bg-surface-subtle text-muted-foreground ring-border/70',
  warning: 'bg-warning/10 text-warning-ink ring-warning/30',
  danger: 'bg-danger/10 text-danger ring-danger/30'
}

function Flag({ tone, children }: { tone: keyof typeof flagTones; children: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${flagTones[tone]}`}
    >
      {children}
    </span>
  )
}

/** Requests waiting for the spend decision; the batch ID travels along so the detail can open the whole submission. */
export function SpendApprovalList({
  onOpen
}: {
  onOpen: (requestId: string, batchId: string | null, ticketId?: string) => void
}) {
  const { t: translate, i18n } = useTranslation('approvalsSpend')
  const { t: employee } = useTranslation('employee')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const { formatDate } = useDashboardFormat()
  const query = useSpendApprovalList({ page, pageSize: 20 })
  const today = new Date().toISOString().slice(0, 10)
  const items = collectTicketRows(
    query.data?.data?.items ?? [],
    (item) => `${item.batchId ?? ''}:${item.routing?.mode ?? ''}`
  )
  const term = search.trim().toLocaleLowerCase(i18n.language)
  const filtered = term
    ? items.filter((group) =>
        group.some((item) =>
          [
            item.plan?.applicationName,
            item.plan?.planName,
            item.softwareName,
            item.requestId,
            item.requester.fullName,
            item.costCenter.code
          ].some((value) => value?.toLocaleLowerCase(i18n.language).includes(term))
        )
      )
    : items
  return (
    <div className='space-y-3'>
      <ApprovalsToolbar>
        <ApprovalsSearch
          label={translate('pageSearch')}
          placeholder={translate('pagePlaceholder')}
          value={search}
          onChange={setSearch}
        />
      </ApprovalsToolbar>
      <ApprovalsQueryState query={query}>
        <ApprovalsTable
          items={filtered}
          emptyMessage={translate(term ? 'layout.noMatch' : 'layout.queueEmpty')}
          emptyDescription={translate(term ? 'layout.noMatchHint' : 'layout.queueEmptyHint')}
          rowKey={(group) => group[0].stepId}
          onOpen={(group) =>
            onOpen(
              group[0].requestId,
              group[0].batchId,
              group[0].routing?.mode === SPEND_ROUTING_MODE.ONE_STEP ? group[0].ticketRef?.id : undefined
            )
          }
          columns={[
            {
              key: 'software',
              label: translate('software'),
              render: (group) => {
                const item = group[0]
                const names = group
                  .map((row) => row.plan?.applicationName ?? row.softwareName ?? translate('software'))
                  .join(', ')
                const plans = group
                  .map((row) => row.plan?.planName)
                  .filter(Boolean)
                  .join(', ')
                return (
                  <div className='space-y-1'>
                    <PrimaryWithDetail primary={names} detail={plans || undefined} />
                    <div className='flex flex-wrap gap-1'>
                      {item.routing?.mode === SPEND_ROUTING_MODE.ONE_STEP && (
                        <Flag tone='neutral'>{translate('routingOneStep')}</Flag>
                      )}
                      {item.lineCount > 1 && (
                        <Flag tone='neutral'>{translate('peopleCount', { count: item.lineCount })}</Flag>
                      )}
                    </div>
                  </div>
                )
              }
            },
            {
              key: 'requester',
              label: translate('requester'),
              render: ([item]) => <PrimaryWithDetail primary={item.requester.fullName} detail={item.costCenter.code} />
            },
            {
              key: 'amount',
              label: translate('amount'),
              numeric: true,
              render: (group) => {
                const complete = !group[0].ticketRef || group.length === group[0].ticketRef.itemCount
                const total = complete ? sumDecimalMoney(group.map((item) => item.amount)) : null
                return total ? formatMoney(total, i18n.language) : employee('requestBundle.unavailable')
              }
            },
            {
              key: 'check',
              label: translate('check'),
              render: (group) => (
                <div className='flex flex-wrap items-center gap-1'>
                  {group.every(
                    (item) =>
                      item.primaryCode === group[0].primaryCode &&
                      item.outcome === group[0].outcome &&
                      Boolean(item.nextYearBudget?.warning) === Boolean(group[0].nextYearBudget?.warning)
                  ) ? (
                    <ApprovalsStatus value={group[0].primaryCode} />
                  ) : (
                    <Flag tone='neutral'>{employee('requestBundle.mixedStates')}</Flag>
                  )}
                  {group.some((item) => item.outcome === BUDGET_CHECK_OUTCOME.USES_RESERVE) && (
                    <Flag tone='warning'>{translate('reserveFlag')}</Flag>
                  )}
                  {group.some((item) => item.nextYearBudget?.warning) && (
                    <Flag tone='warning'>{translate('nextYearFlag')}</Flag>
                  )}
                </div>
              )
            },
            {
              key: 'dueOn',
              label: translate('dueOn'),
              numeric: true,
              align: 'center',
              render: (group) => (
                <div className='space-y-1'>
                  {[...new Set(group.map((item) => item.dueOn))].map((dueOn) => (
                    <div key={dueOn}>
                      <div>{formatDate(dueOn)}</div>
                      {dueOn < today && <Flag tone='danger'>{translate('overdue')}</Flag>}
                    </div>
                  ))}
                </div>
              )
            }
          ]}
        />
        <ApprovalsPagination
          pagination={query.data?.data?.pagination}
          onPageChange={(nextPage) => {
            setSearch('')
            setPage(nextPage)
          }}
        />
      </ApprovalsQueryState>
    </div>
  )
}
