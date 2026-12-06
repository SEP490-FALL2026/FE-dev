import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { StockReviewListResponseDtoDataItemsItem } from '~/shared/api/generated/model/stock-reviews'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'
import { ItDetailDialog } from '../../shared/components/it-detail-dialog'
import { itButtonClass } from '../../shared/components/it-form'
import { useItFormat } from '../../shared/hooks/use-it-format'

export function StockReviewDetail({
  row,
  onClose,
  onOpenTask
}: {
  row: StockReviewListResponseDtoDataItemsItem
  onClose: () => void
  onOpenTask: (id: string) => void
}) {
  const { t: translate, i18n } = useTranslation('itStock')
  const { formatDate, formatNumber } = useItFormat()
  const unknown = translate('unknown')
  const money = (value: { amount: string; currency: string } | null) =>
    (value && formatDecimalMoney(value, i18n.language)) ?? unknown
  const task = row.task
  const fields = [
    { label: translate('responsible'), value: row.responsibleItAdmin?.fullName ?? unknown },
    {
      label: translate('vendorMinimum'),
      value: row.vendorMinimumSeats === null ? unknown : formatNumber(row.vendorMinimumSeats)
    },
    { label: translate('vacantDays'), value: row.vacantDays === null ? unknown : formatNumber(row.vacantDays) },
    { label: translate('paid'), value: money(row.paid) },
    {
      label: translate('nextAdjustment'),
      value: row.nextAdjustmentOn ? (
        <Link
          className='font-medium text-primary-ink underline underline-offset-2'
          to={{
            search: `?${new URLSearchParams({ tab: 'renewals', view: 'subscriptions', subscriptionId: row.subject.id })}`
          }}
        >
          {formatDate(row.nextAdjustmentOn)}
        </Link>
      ) : (
        unknown
      )
    },
    ...(row.labels
      ? [
          { label: translate('missed'), value: money(row.labels.missedAdjustment) },
          { label: translate('reducible'), value: money(row.labels.reducible) },
          ...Object.entries(row.labels.lockedUntil).map(([date, value]) => ({
            label: translate('lockedUntil', { date: formatDate(date) }),
            value: money(value)
          }))
        ]
      : [])
  ]
  return (
    <ItDetailDialog
      title={row.subject.applicationName ?? row.subject.planName ?? translate('details')}
      onClose={onClose}
    >
      <div className='space-y-5 text-sm [overflow-wrap:anywhere]'>
        <dl className='grid gap-4 sm:grid-cols-2'>
          {fields.map(({ label, value }) => (
            <div key={label}>
              <dt className='text-muted-foreground'>{label}</dt>
              <dd className='mt-1 font-medium tabular-nums'>{value}</dd>
            </div>
          ))}
        </dl>
        <section className='space-y-2 border-t border-border/60 pt-4'>
          <h3 className='font-semibold'>{translate('source')}</h3>
          {row.vacatedFrom.length ? (
            <ul className='space-y-2'>
              {row.vacatedFrom.map((source) => (
                <li key={source.assignmentId} className='flex flex-wrap justify-between gap-x-4'>
                  <span>{source.departmentName ?? translate('unknownDepartment')}</span>
                  <span className='tabular-nums text-muted-foreground'>{formatDate(source.endedOn)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>{unknown}</p>
          )}
        </section>
        {task && (
          <div className='flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4'>
            <div>
              <p className='font-semibold'>{translate(`states.${task.state}`, { defaultValue: unknown })}</p>
              <p className='text-muted-foreground tabular-nums'>
                {translate('due')}
                {' · '}
                {formatDate(task.dueOn)}
              </p>
            </div>
            <button type='button' className={itButtonClass} onClick={() => onOpenTask(task.id)}>
              {translate('openTask')}
            </button>
          </div>
        )}
      </div>
    </ItDetailDialog>
  )
}
