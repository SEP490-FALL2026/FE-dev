import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  StockIdleTaskListState,
  type StockIdleTaskListResponseDtoDataItemsItem as Task
} from '~/shared/api/generated/model/stock-idle-tasks'
import {
  getStockIdleTaskListQueryKey,
  stockIdleTaskList,
  useStockIdleTaskList
} from '~/shared/api/generated/operations/stock-idle-tasks/stock-idle-task-list'
import {
  FinanceButton,
  FinanceEmpty,
  FinanceField,
  FinancePagination,
  FinanceQueryState,
  FinanceSection,
  FinanceStat,
  FinanceStatGrid,
  FinanceStatus,
  FinanceToolbar,
  financeInputClass
} from '../shared/components/finance-ui'
import { FinanceTable } from '../shared/components/finance-table'
import { formatDay } from '../shared/finance-date'
import { stockMonthLabel, stockPercent, stockPersonName, stockSubjectName } from './stock-format'

type OpenSubject = (subject: Task['subject']) => void

export function StockTasksPanel({
  taskId,
  onBack,
  onOpenTask,
  onOpenSubject
}: {
  taskId?: string
  onBack: () => void
  onOpenTask: (id: string) => void
  onOpenSubject: OpenSubject
}) {
  const { t, i18n } = useTranslation('financeReview')
  const [state, setState] = useState<StockIdleTaskListState>(StockIdleTaskListState.OPEN)
  const [page, setPage] = useState(1)
  const [month, setMonth] = useState('')
  const validMonth = month === '' || /^\d{4}-(0[1-9]|1[0-2])$/.test(month)
  const query = useStockIdleTaskList(
    { state, page, pageSize: 20, ...(month ? { month } : {}) },
    { query: { enabled: !taskId && validMonth } }
  )
  const result = query.data?.data

  if (taskId) return <StockTaskDetail key={taskId} id={taskId} onBack={onBack} onOpenSubject={onOpenSubject} />

  return (
    <FinanceSection title={t('stock.tasksTab')}>
      <FinanceToolbar>
        <div className='flex flex-wrap gap-2'>
          {Object.values(StockIdleTaskListState).map((value) => (
            <FinanceButton
              key={value}
              variant='ghost'
              aria-pressed={state === value}
              onClick={() => {
                setState(value)
                setPage(1)
              }}
            >
              {t(`stock.states.${value}`)}
            </FinanceButton>
          ))}
        </div>
        <div className='w-full sm:w-56'>
          <FinanceField label={t('stock.taskMonth')} error={validMonth ? null : t('stock.invalidTaskMonth')}>
            <input
              type='month'
              className={financeInputClass}
              value={month}
              onChange={(event) => {
                setMonth(event.target.value)
                setPage(1)
              }}
            />
          </FinanceField>
        </div>
      </FinanceToolbar>
      {validMonth && (
        <FinanceQueryState query={query}>
          {result?.items.length === 0 ? (
            <FinanceEmpty message={t('stock.noTasks')} />
          ) : (
            <FinanceTable
              items={result?.items ?? []}
              rowKey={(task) => task.id}
              onOpen={(task) => onOpenTask(task.id)}
              columns={[
                {
                  key: 'subject',
                  label: t('stock.subject'),
                  render: ({ subject }) => (
                    <div>
                      <div className='font-medium'>{stockSubjectName(subject) || t('stock.unknownSubject')}</div>
                      <div className='text-xs text-muted-foreground'>{t(`stock.kinds.${subject.kind}`)}</div>
                    </div>
                  )
                },
                {
                  key: 'month',
                  label: t('stock.taskMonth'),
                  numeric: true,
                  render: (task) => stockMonthLabel(task.month, i18n.language)
                },
                {
                  key: 'ratio',
                  label: t('stock.ratioAtOpening'),
                  numeric: true,
                  render: (task) => stockPercent(task.ratioPercent, i18n.language)
                },
                { key: 'assignee', label: t('stock.assignee'), render: (task) => stockPersonName(task.assignee) },
                {
                  key: 'dueOn',
                  label: t('stock.dueOn'),
                  numeric: true,
                  render: (task) => formatDay(task.dueOn, i18n.language)
                },
                { key: 'status', label: t('state'), render: (task) => <StockTaskStatus task={task} /> },
                ...(state === 'DONE'
                  ? [
                      {
                        key: 'outcome',
                        label: t('stock.outcome'),
                        render: (task: Task) => (task.outcome ? t(`stock.outcomes.${task.outcome}`) : '—')
                      }
                    ]
                  : [])
              ]}
            />
          )}
          <FinancePagination pagination={result?.pagination} onPageChange={setPage} />
        </FinanceQueryState>
      )}
    </FinanceSection>
  )
}

async function readStockTask(id: string, signal: AbortSignal): Promise<Task | null> {
  // The review can point to an open task from an earlier month. Look up its id across the unfiltered list.
  let lastPage = 1
  for (let page = 1; page <= lastPage; page += 1) {
    const { data } = await stockIdleTaskList({ page, pageSize: 100 }, undefined, signal)
    const match = data?.items.find((task) => task.id.toLowerCase() === id.toLowerCase())
    if (match) return match
    lastPage = data?.pagination.totalPages ?? 0
  }
  return null
}

function StockTaskDetail({
  id,
  onBack,
  onOpenSubject
}: {
  id: string
  onBack: () => void
  onOpenSubject: OpenSubject
}) {
  const { t, i18n } = useTranslation('financeReview')
  const query = useQuery({
    queryKey: [...getStockIdleTaskListQueryKey(), 'detail', id],
    queryFn: ({ signal }) => readStockTask(id, signal)
  })
  const task = query.data
  const name = task ? stockSubjectName(task.subject) : ''
  return (
    <FinanceSection
      title={name || t('stock.taskDetail')}
      actions={
        <>
          <FinanceButton variant='ghost' onClick={onBack}>
            {t('stock.backToTasks')}
          </FinanceButton>
          {task && name && (
            <FinanceButton onClick={() => onOpenSubject(task.subject)}>
              {t(task.subject.kind === 'SUBSCRIPTION' ? 'stock.openSubscription' : 'stock.openLot')}
            </FinanceButton>
          )}
        </>
      }
    >
      <FinanceQueryState query={query} skeleton='detail'>
        {task ? (
          <div className='space-y-4'>
            <StockTaskStatus task={task} />
            <FinanceStatGrid columns={4}>
              <FinanceStat label={t('stock.taskMonth')} value={stockMonthLabel(task.month, i18n.language)} />
              <FinanceStat label={t('stock.ratioAtOpening')} value={stockPercent(task.ratioPercent, i18n.language)} />
              <FinanceStat label={t('stock.assignee')} value={stockPersonName(task.assignee)} />
              <FinanceStat label={t('stock.dueOn')} value={formatDay(task.dueOn, i18n.language)} />
              <FinanceStat label={t('stock.createdOn')} value={formatDay(task.createdAt, i18n.language)} />
            </FinanceStatGrid>
            {task.outcome && (
              <FinanceSection title={t('stock.outcome')}>
                <FinanceStatGrid>
                  <FinanceStat label={t('stock.outcome')} value={t(`stock.outcomes.${task.outcome}`)} />
                  <FinanceStat label={t('stock.recordedBy')} value={stockPersonName(task.doneBy)} />
                  <FinanceStat label={t('stock.recordedOn')} value={formatDay(task.doneAt, i18n.language)} />
                </FinanceStatGrid>
                {task.note && (
                  <p className='whitespace-pre-wrap break-words rounded-lg border border-border/70 bg-surface p-4 text-sm'>
                    {task.note}
                  </p>
                )}
              </FinanceSection>
            )}
          </div>
        ) : (
          <FinanceEmpty message={t('stock.taskNotFound')} />
        )}
      </FinanceQueryState>
    </FinanceSection>
  )
}

function StockTaskStatus({ task }: { task: Task }) {
  const { t } = useTranslation('financeReview')
  return (
    <div className='flex flex-wrap gap-1.5'>
      <FinanceStatus value={task.state === 'DONE' ? 'COMPLETED' : 'PENDING'} label={t(`stock.states.${task.state}`)} />
      {task.overdue && <FinanceStatus value='OVERDUE' label={t('stock.overdue')} />}
    </div>
  )
}
