import { useTranslation } from 'react-i18next'
import { useInvoiceTaskGet } from '~/shared/api/generated/operations/invoice-tasks/invoice-task-get'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import type { InvoiceTaskResponseDtoDataSubmitHint } from '~/shared/api/generated/model/invoice-tasks/invoiceTaskResponseDtoDataSubmitHint'
import { useItFormat } from '../../shared/hooks/use-it-format'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { itButtonClass } from '../../shared/components/it-form'
import { InvoiceTaskState } from '../enums/invoice-task-state'
import { InvoiceTaskSource } from '../enums/invoice-task-source'

export function InvoiceTaskDetail({
  id,
  onBack,
  onSubmit
}: {
  id: string
  onBack: () => void
  onSubmit: (hint: InvoiceTaskResponseDtoDataSubmitHint) => void
}) {
  const { t: translate } = useTranslation('itInvoiceTasks')
  const { formatDate, formatDateTime } = useItFormat()
  const query = useInvoiceTaskGet(id, { query: { retry: false, staleTime: 0, refetchOnMount: 'always' } })
  const me = useMeGet()
  const task = query.data?.data
  const hint = task?.submitHint
  const link = hint?.link
  const validLink = Boolean(
    task &&
    link &&
    Object.values(link).filter(Boolean).length === 1 &&
    (task.source === InvoiceTaskSource.SUBSCRIPTION
      ? link.subscriptionId === task.subject.id
      : task.source === InvoiceTaskSource.REQUEST
        ? link.requestId === task.subject.id
        : task.source === InvoiceTaskSource.LICENSE_LOT && link.licenseLotId === task.subject.id)
  )
  const canSubmit =
    task?.state === InvoiceTaskState.OPEN &&
    validLink &&
    Boolean(hint?.servicePeriodMonth) &&
    !query.isFetching &&
    !me.isFetching &&
    !me.isError &&
    me.data?.data?.roles.includes('IT_ADMIN') === true &&
    !!task.assignee &&
    task.assignee.employeeId === me.data.data.employee.id
  const unknown = translate('unknown')
  return (
    <section className='space-y-4'>
      <button type='button' className={itButtonClass} onClick={onBack}>
        {translate('back')}
      </button>
      <ItQueryState query={query}>
        {task ? (
          <>
            <h2 className='break-words text-xl font-semibold tracking-tight [text-wrap:balance]'>
              {task.subject.applicationName ?? unknown} · {task.subject.planName ?? unknown}
            </h2>
            <p className='text-sm text-muted-foreground'>{translate('lifecycleHint')}</p>
            <dl className='grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2'>
              {[
                [translate('status'), translate(`states.${task.state}`, { defaultValue: unknown })],
                [translate('source'), translate(`sources.${task.source}`, { defaultValue: unknown })],
                [translate('serviceMonth'), task.servicePeriodMonth],
                [translate('paymentDate'), formatDate(task.paymentDate)],
                [translate('dueOn'), formatDate(task.dueOn)],
                [translate('assignee'), task.assignee?.fullName ?? translate('unassigned')],
                [translate('createdAt'), formatDateTime(task.createdAt)],
                ...(task.closedReason
                  ? [
                      [
                        translate('closedReason'),
                        translate(`closedReasons.${task.closedReason}`, { defaultValue: unknown })
                      ]
                    ]
                  : []),
                ...(task.closedAt ? [[translate('closedAt'), formatDateTime(task.closedAt)]] : [])
              ].map(([label, value]) => (
                <div key={label} className='min-w-0'>
                  <dt className='text-xs text-muted-foreground'>{label}</dt>
                  <dd className='mt-1 break-words text-sm'>{value}</dd>
                </div>
              ))}
            </dl>
            {task.overdue && task.state === InvoiceTaskState.OPEN && (
              <p className='text-sm text-warning-ink'>{translate('overdue')}</p>
            )}
            {canSubmit && hint && (
              <button type='button' className={itButtonClass} onClick={() => onSubmit(hint)}>
                {translate('submit')}
              </button>
            )}
          </>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
    </section>
  )
}
