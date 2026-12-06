import { useTranslation } from 'react-i18next'
import { useInvoiceTaskList } from '~/shared/api/generated/operations/invoice-tasks/invoice-task-list'
import type { InvoiceTaskResponseDtoDataSubmitHint } from '~/shared/api/generated/model/invoice-tasks/invoiceTaskResponseDtoDataSubmitHint'
import { useItFormat } from '../../shared/hooks/use-it-format'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { itButtonClass } from '../../shared/components/it-form'
import { InvoiceTaskState } from '../enums/invoice-task-state'
import { InvoiceTaskSource } from '../enums/invoice-task-source'
import { useInvoiceTaskNavigation } from '../hooks/use-invoice-task-navigation'
import { InvoiceTaskDetail } from './invoice-task-detail'

export function InvoiceTasks({ onSubmit }: { onSubmit: (hint: InvoiceTaskResponseDtoDataSubmitHint) => void }) {
  const { t: translate } = useTranslation('itInvoiceTasks')
  const { formatDate } = useItFormat()
  const { selectedId, page, state, source, overdue, update } = useInvoiceTaskNavigation()
  const query = useInvoiceTaskList(
    { page, pageSize: 20, state, source, overdue },
    {
      query: { enabled: !selectedId, retry: false, staleTime: 0, refetchOnMount: 'always' }
    }
  )
  const unknown = translate('unknown')
  if (selectedId)
    return <InvoiceTaskDetail id={selectedId} onBack={() => update({ invoiceTaskId: undefined })} onSubmit={onSubmit} />
  return (
    <section className='space-y-4'>
      <p className='text-sm text-muted-foreground'>{translate('hint')}</p>
      <div className='soft-panel grid gap-3 p-3 sm:grid-cols-3'>
        <ItChoiceSelect
          label={translate('status')}
          value={state ?? 'ALL'}
          options={[
            { value: 'ALL', label: translate('allStates') },
            ...Object.values(InvoiceTaskState).map((value) => ({ value, label: translate(`states.${value}`) }))
          ]}
          onChange={(value) => update({ taskState: value, taskOverdue: undefined, page: '1' })}
        />
        <ItChoiceSelect
          label={translate('deadline')}
          value={overdue ?? ''}
          options={[
            { value: '', label: translate('allDeadlines') },
            { value: 'true', label: translate('overdue') },
            { value: 'false', label: translate('notOverdue') }
          ]}
          onChange={(value) =>
            update({ taskOverdue: value, ...(value === 'true' ? { taskState: InvoiceTaskState.OPEN } : {}), page: '1' })
          }
        />
        <ItChoiceSelect
          label={translate('source')}
          value={source ?? ''}
          options={[
            { value: '', label: translate('allSources') },
            ...Object.values(InvoiceTaskSource).map((value) => ({ value, label: translate(`sources.${value}`) }))
          ]}
          onChange={(value) => update({ taskSource: value, page: '1' })}
        />
      </div>
      <ItQueryState query={query}>
        <div className='divide-y divide-border rounded-lg border border-border bg-surface'>
          {query.data?.data?.items.map((task) => (
            <article key={task.id} className='flex flex-wrap items-center justify-between gap-3 p-4'>
              <div className='min-w-0 space-y-1'>
                <h2 className='break-words font-medium'>
                  {task.subject.applicationName ?? unknown} · {task.subject.planName ?? unknown}
                </h2>
                <p className='text-sm text-muted-foreground'>
                  {translate(`sources.${task.source}`, { defaultValue: unknown })} ·{' '}
                  {translate(`states.${task.state}`, { defaultValue: unknown })}
                </p>
                <p className='text-right font-mono text-sm tabular-nums'>
                  {task.servicePeriodMonth} · {translate('dueDate', { date: formatDate(task.dueOn) })}
                </p>
                {task.overdue && <p className='text-sm text-warning-ink'>{translate('overdue')}</p>}
                {task.closedReason && (
                  <p className='text-sm'>
                    {translate(`closedReasons.${task.closedReason}`, { defaultValue: unknown })}
                  </p>
                )}
              </div>
              <button type='button' className={itButtonClass} onClick={() => update({ invoiceTaskId: task.id })}>
                {translate('open')}
              </button>
            </article>
          ))}
          {!query.data?.data?.items.length && <ItEmpty />}
        </div>
      </ItQueryState>
      <ItPagination
        page={page}
        pageSize={20}
        total={query.data?.data?.pagination.totalItems ?? 0}
        disabled={query.isFetching}
        onChange={(value) => update({ page: String(value) })}
      />
    </section>
  )
}
