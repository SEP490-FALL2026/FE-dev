import { useTranslation } from 'react-i18next'
import type { QueuePageResponseDtoDataItemsItem } from '~/shared/api/generated/model/ghost-seats/queuePageResponseDtoDataItemsItem'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { moneyFromMinor } from '~/shared/lib/money'
import { ManagerMoney } from '../../shared/components/manager-api-ui'
import { evidenceConfidence, evidenceSaving, otherAccountDays } from '../ghost-seat-evidence'

export function ManagerGhostQueue({
  items,
  onOpen
}: {
  items: QueuePageResponseDtoDataItemsItem[]
  onOpen: (id: string) => void
}) {
  const { t: translate } = useTranslation('manager')
  // Keep server order and pagination, grouping only entries on the current page.
  const groups = new Map<string, QueuePageResponseDtoDataItemsItem[]>()
  for (const item of items) {
    const key = item.holder.employeeId
    const entries = groups.get(key)
    if (entries) entries.push(item)
    else groups.set(key, [item])
  }
  return (
    <ul className='divide-y divide-border/60'>
      {Array.from(groups, ([holderId, entries]) => (
        <li key={holderId} className='py-4'>
          <h3 className='flex flex-wrap items-baseline gap-2 font-medium'>
            <span className='min-w-0 truncate' title={entries[0].holder.fullName}>
              {entries[0].holder.fullName}
            </span>
            {entries[0].selfSeat && <span className='text-xs text-primary-ink'>{translate('ghost.self')}</span>}
          </h3>
          <ul className='divide-y divide-border/40'>
            {entries.map((item) => (
              <li key={item.id}>
                <GhostQueueRow item={item} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}

function GhostQueueRow({ item, onOpen }: { item: QueuePageResponseDtoDataItemsItem; onOpen: (id: string) => void }) {
  const { t: translate } = useTranslation('manager')
  const { formatDate, formatNumber } = useWorkspaceFormat()
  const outsideDays = otherAccountDays(item)
  const confidence = evidenceConfidence(item.evidence?.confidence)
  const saving = evidenceSaving(item.evidence?.potentialSaving)
  return (
    <button
      type='button'
      className='grid min-h-20 w-full grid-cols-1 items-center gap-3 rounded-md px-2 py-3 text-left text-sm hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-primary sm:grid-cols-[minmax(0,1fr)_auto]'
      onClick={() => onOpen(item.id)}
    >
      <span className='min-w-0 space-y-2'>
        <span
          className='block truncate font-medium'
          title={`${item.application.applicationName} · ${item.plan.planName}`}
        >
          {item.application.applicationName} · {item.plan.planName}
        </span>
        <span className='flex flex-wrap items-center gap-2 text-xs text-muted-foreground'>
          <span>
            {item.tier
              ? translate(`ghost.tiers.${item.tier}`, { defaultValue: translate('unknownStatus') })
              : translate('unknownStatus')}
          </span>
          {confidence && (
            <span className='rounded-md bg-surface-subtle px-2 py-1'>
              {translate('ghost.confidence')} · {translate(`ghost.confidences.${confidence}`)}
            </span>
          )}
          {outsideDays !== null && outsideDays > 0 && (
            <span className='font-medium text-warning-ink'>
              {translate('ghost.outsideDays', { days: formatNumber(outsideDays) })}
            </span>
          )}
        </span>
        {item.returnReason && (
          <span className='block truncate text-xs text-warning-ink' title={item.returnReason}>
            {translate('ghost.returned')} · {item.returnReason}
          </span>
        )}
      </span>
      <span className='flex flex-wrap items-center justify-between gap-2 text-right text-xs text-muted-foreground sm:flex-col sm:items-end'>
        {saving && (
          <span className='flex flex-wrap items-center justify-end gap-1'>
            <span>{translate('ghost.estimatedMonthly')}</span>
            <ManagerMoney money={moneyFromMinor(saving.monthlyAmountMinor, saving.currency)} />
          </span>
        )}
        <span className={`ml-auto font-mono tabular-nums ${item.overdue ? 'text-danger-ink' : ''}`}>
          {translate(item.overdue ? 'ghost.overdue' : 'ghost.due')} ·{' '}
          {item.decisionDueOn ? formatDate(item.decisionDueOn) : translate('empty')}
        </span>
      </span>
    </button>
  )
}
