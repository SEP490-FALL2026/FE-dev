import { useTranslation } from 'react-i18next'
import type { QueueResponseDtoDataItemsItem } from '~/shared/api/generated/model/spend-submission/queueResponseDtoDataItemsItem'
import { RequestReserveAmounts } from '~/entities/request/components/request-reserve-amounts'
import { ManagerButton, ManagerMoney, ManagerStatus } from '../../shared/components/manager-api-ui'
import { SPEND_QUEUE_STAGE } from '../enums/spend-queue-stage'
import { BUDGET_OUTCOME } from '../enums/budget-outcome'

export function ManagerSpendQueueStatus({
  items,
  onReserve
}: {
  items: QueueResponseDtoDataItemsItem[]
  onReserve: (item: QueueResponseDtoDataItemsItem) => void
}) {
  const { t: translate } = useTranslation('manager')
  const { t: flow } = useTranslation('requestFlow')
  const { t: employee } = useTranslation('employee')
  const first = items[0]
  const same = items.every(
    (item) =>
      item.stage === first.stage &&
      item.budgetOutcome === first.budgetOutcome &&
      item.readyToSubmit === first.readyToSubmit &&
      item.replyNoteRequired === first.replyNoteRequired &&
      JSON.stringify(item.blockedReasons) === JSON.stringify(first.blockedReasons) &&
      JSON.stringify(item.overBy) === JSON.stringify(first.overBy)
  )
  return (
    <div className='min-w-0 space-y-3'>
      {!same && <p className='text-xs text-muted-foreground'>{employee('requestBundle.mixedStates')}</p>}
      {items.map((item, index) => (
        <div key={item.requestId} className='min-w-0 space-y-2'>
          {items.length > 1 && (!same || (item.reserveDraw && item.reserveDrawCap)) && (
            <p className='text-xs font-medium [overflow-wrap:anywhere]'>
              {item.plan?.applicationName ?? item.softwareName ?? translate('notReported')}
            </p>
          )}
          {(!same || index === 0) && (
            <>
              {item.stage === SPEND_QUEUE_STAGE.BLOCKED && !item.blockedReasons.length && !item.replyNoteRequired ? (
                <p className='text-xs text-muted-foreground'>{translate('previouslyBlocked')}</p>
              ) : (
                <ManagerStatus value={item.stage} />
              )}
              {item.budgetOutcome && <p className='text-xs'>{flow(item.budgetOutcome)}</p>}
              {item.blockedReasons.map((reason) => (
                <p key={reason} className='text-xs text-warning-ink'>
                  {flow(reason, { defaultValue: flow('unknown') })}
                </p>
              ))}
              {item.overBy && <ManagerMoney money={item.overBy} />}
              {item.replyNoteRequired && <p className='text-xs text-warning-ink'>{flow('ticket.replyBatchHint')}</p>}
              {/* readyToSubmit describes price availability, independent of the budget check. */}
              {!item.readyToSubmit && <p className='text-xs text-warning-ink'>{translate('notReady')}</p>}
              {item.readyToSubmit &&
                item.stage !== SPEND_QUEUE_STAGE.RESERVE_CONFIRMATION &&
                item.budgetOutcome === BUDGET_OUTCOME.WITHIN_BASE &&
                !item.replyNoteRequired &&
                !item.blockedReasons.length && (
                  <p className='text-xs text-success'>
                    {translate(item.stage === SPEND_QUEUE_STAGE.BLOCKED ? 'canResubmit' : 'ready')}
                  </p>
                )}
            </>
          )}
          {item.reserveDraw && item.reserveDrawCap && (
            <div className='space-y-1'>
              <p className='text-xs font-medium'>{translate('lastReserveCheck')}</p>
              <RequestReserveAmounts amounts={item} compact />
            </div>
          )}
          {item.stage === SPEND_QUEUE_STAGE.RESERVE_CONFIRMATION && !item.replyNoteRequired && (
            <ManagerButton
              onClick={(event) => {
                event.stopPropagation()
                onReserve(item)
              }}
            >
              {flow('confirmReserve')}
              {items.length > 1 ? ` · ${item.plan?.applicationName ?? item.softwareName ?? ''}` : ''}
            </ManagerButton>
          )}
        </div>
      ))}
    </div>
  )
}
