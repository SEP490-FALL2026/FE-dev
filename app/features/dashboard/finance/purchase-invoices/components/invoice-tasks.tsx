import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  InvoiceTaskListOverdue,
  InvoiceTaskListSource,
  InvoiceTaskListState
} from '~/shared/api/generated/model/invoice-tasks'
import { useInvoiceTaskGet, useInvoiceTaskList } from '~/shared/api/generated/operations/invoice-tasks'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { FinanceTable } from '../../shared/components/finance-table'
import {
  FinanceButton,
  FinanceEmpty,
  FinanceField,
  FinancePage,
  FinancePagination,
  FinanceQueryState,
  FinanceSection,
  FinanceSelect,
  FinanceStat,
  FinanceStatGrid,
  FinanceStatus,
  FinanceToolbar
} from '../../shared/components/finance-ui'
import { useFinanceList } from '../../shared/hooks/use-finance-list'
import { formatInvoiceDate } from '../invoice-label'

export function InvoiceTaskListPanel({ onOpenTask }: { onOpenTask?: (id: string) => void }) {
  const { t, i18n } = useTranslation('financePurchases')
  const { page, pageSize, setPage } = useFinanceList()
  const [state, setState] = useState<InvoiceTaskListState | ''>(InvoiceTaskListState.OPEN)
  const [overdue, setOverdue] = useState<InvoiceTaskListOverdue | ''>('')
  const [source, setSource] = useState<InvoiceTaskListSource | ''>('')
  const query = useInvoiceTaskList({
    page,
    pageSize,
    ...(state ? { state } : {}),
    ...(overdue ? { overdue } : {}),
    ...(source ? { source } : {})
  })
  const data = query.data?.data

  return (
    <FinanceSection title={t('invoice.tasks')}>
      <FinanceToolbar>
        <FinanceField label={t('invoice.state')}>
          <FinanceSelect
            value={state}
            options={[
              { value: '', label: t('all') },
              ...Object.values(InvoiceTaskListState).map((value) => ({ value, label: t(`tasks.states.${value}`) }))
            ]}
            onValueChange={(value) => {
              setState(Object.values(InvoiceTaskListState).find((state) => state === value) ?? '')
              setPage(1)
            }}
          />
        </FinanceField>
        <FinanceField label={t('tasks.deadline')}>
          <FinanceSelect
            value={overdue}
            options={[
              { value: '', label: t('all') },
              { value: InvoiceTaskListOverdue.true, label: t('tasks.overdue') },
              { value: InvoiceTaskListOverdue.false, label: t('tasks.notOverdue') }
            ]}
            onValueChange={(value) => {
              setOverdue(Object.values(InvoiceTaskListOverdue).find((overdue) => overdue === value) ?? '')
              setPage(1)
            }}
          />
        </FinanceField>
        <FinanceField label={t('tasks.source')}>
          <FinanceSelect
            value={source}
            options={[
              { value: '', label: t('all') },
              ...Object.values(InvoiceTaskListSource).map((value) => ({ value, label: t(`tasks.sources.${value}`) }))
            ]}
            onValueChange={(value) => {
              setSource(Object.values(InvoiceTaskListSource).find((source) => source === value) ?? '')
              setPage(1)
            }}
          />
        </FinanceField>
      </FinanceToolbar>
      <FinanceQueryState query={query}>
        {data?.items.length ? (
          <FinanceTable
            items={data.items}
            rowKey={(task) => task.id}
            onOpen={onOpenTask ? (task) => onOpenTask(task.id) : undefined}
            columns={[
              {
                key: 'subject',
                label: t('tasks.subject'),
                render: ({ subject, source }) => (
                  <div>
                    <div className='font-medium'>{subject.applicationName ?? subject.planName ?? t('none')}</div>
                    <div className='text-xs text-muted-foreground'>{t(`tasks.sources.${source}`)}</div>
                  </div>
                )
              },
              { key: 'month', label: t('invoice.servicePeriodMonth'), render: (task) => task.servicePeriodMonth },
              {
                key: 'deadline',
                label: t('tasks.deadline'),
                render: (task) => <time dateTime={task.dueOn}>{formatInvoiceDate(task.dueOn, i18n.language)}</time>
              },
              {
                key: 'assignee',
                label: t('tasks.assignee'),
                render: (task) => task.assignee?.fullName ?? t('tasks.unassigned')
              },
              {
                key: 'state',
                label: t('invoice.state'),
                render: (task) => (
                  <FinanceStatus
                    value={task.overdue ? 'OVERDUE' : task.state === 'OPEN' ? 'PENDING' : 'COMPLETED'}
                    label={task.overdue ? t('tasks.overdue') : t(`tasks.states.${task.state}`)}
                  />
                )
              }
            ]}
          />
        ) : (
          <FinanceEmpty message={t('tasks.empty')} />
        )}
        <FinancePagination pagination={data?.pagination} onPageChange={setPage} />
      </FinanceQueryState>
    </FinanceSection>
  )
}

export function InvoiceTaskDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { t, i18n } = useTranslation('financePurchases')
  const { formatDateTime } = useWorkspaceFormat()
  const query = useInvoiceTaskGet(id, { query: { retry: false, staleTime: 0 } })
  const task = query.data?.data

  return (
    <FinancePage title={t('tasks.detail')} actions={<FinanceButton onClick={onBack}>{t('tasks.back')}</FinanceButton>}>
      <FinanceQueryState query={query}>
        {task && (
          <FinanceStatGrid>
            <FinanceStat label={t('tasks.subject')} value={task.subject.applicationName ?? t('none')} />
            <FinanceStat label={t('tasks.plan')} value={task.subject.planName ?? t('none')} />
            <FinanceStat label={t('tasks.source')} value={t(`tasks.sources.${task.source}`)} />
            <FinanceStat label={t('tasks.paymentDate')} value={formatInvoiceDate(task.paymentDate, i18n.language)} />
            <FinanceStat label={t('invoice.servicePeriodMonth')} value={task.servicePeriodMonth} />
            <FinanceStat label={t('tasks.deadline')} value={formatInvoiceDate(task.dueOn, i18n.language)} />
            <FinanceStat label={t('tasks.assignee')} value={task.assignee?.fullName ?? t('tasks.unassigned')} />
            <FinanceStat
              label={t('invoice.state')}
              value={task.overdue ? t('tasks.overdue') : t(`tasks.states.${task.state}`)}
            />
            <FinanceStat label={t('tasks.createdAt')} value={formatDateTime(task.createdAt)} />
            {task.closedReason && (
              <FinanceStat label={t('tasks.closedReason')} value={t(`tasks.closedReasons.${task.closedReason}`)} />
            )}
            {task.closedAt && <FinanceStat label={t('tasks.closedAt')} value={formatDateTime(task.closedAt)} />}
          </FinanceStatGrid>
        )}
      </FinanceQueryState>
    </FinancePage>
  )
}
