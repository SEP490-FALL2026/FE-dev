import { useTranslation } from 'react-i18next'
import type { StockIdleTaskListResponseDtoDataItemsItem } from '~/shared/api/generated/model/stock-idle-tasks'
import { useItFormat } from '../../shared/hooks/use-it-format'

export function StockTaskResult({ task }: { task: StockIdleTaskListResponseDtoDataItemsItem }) {
  const { t: translate } = useTranslation('itStock')
  const { formatDateTime } = useItFormat()
  if (!task.outcome) return translate('unknown')
  return (
    <div className='space-y-1 [overflow-wrap:anywhere]'>
      <p className='font-medium'>{translate(`outcomes.${task.outcome}`, { defaultValue: translate('unknown') })}</p>
      {task.note && <p className='whitespace-pre-wrap'>{task.note}</p>}
      {task.doneBy && <p className='text-xs text-muted-foreground'>{task.doneBy.fullName}</p>}
      {task.doneAt && <p className='text-xs text-muted-foreground tabular-nums'>{formatDateTime(task.doneAt)}</p>}
    </div>
  )
}
