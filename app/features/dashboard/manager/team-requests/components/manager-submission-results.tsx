import { useTranslation } from 'react-i18next'
import type {
  QueueResponseDtoDataItemsItem,
  SubmitBatchResponseDtoDataResultsItem
} from '~/shared/api/generated/model/spend-submission'

export type SubmittedBatchResult = SubmitBatchResponseDtoDataResultsItem & { label: string }

export function snapshotBatchLabels(items: QueueResponseDtoDataItemsItem[], itemLabel: (position: number) => string) {
  return new Map(
    items.map((item) => [
      item.requestId,
      [
        item.plan?.applicationName ?? item.softwareName,
        item.plan?.planName,
        item.ticketRef ? `${itemLabel(item.ticketRef.position)} · ${item.ticketRef.id}` : item.requestId
      ]
        .filter(Boolean)
        .join(' · ')
    ])
  )
}

export function ManagerSubmissionResults({ results }: { results: SubmittedBatchResult[] }) {
  const { t: flow } = useTranslation('requestFlow')
  if (!results.length) return null
  return (
    <section
      aria-label={flow('ticket.results')}
      className='space-y-3 border-t border-border/60 pt-4'
      aria-live='polite'
    >
      <h3 className='font-semibold'>{flow('ticket.results')}</h3>
      {results.map((item) => (
        <p key={item.requestId} className='flex flex-wrap justify-between gap-2 text-sm'>
          <span className='min-w-0 break-words'>{item.label}</span>
          <span>
            {flow(`ticket.batchOutcomes.${item.outcome}`)}
            {item.stopReason && (
              <>
                {' '}
                ·{' '}
                {item.stopReason === 'REPLY_NOTE_REQUIRED'
                  ? flow('ticket.replyRequired')
                  : flow(item.stopReason, { defaultValue: flow('ticket.error') })}
              </>
            )}
          </span>
        </p>
      ))}
    </section>
  )
}
