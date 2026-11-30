import { useTranslation } from 'react-i18next'
import type {
  TicketNeedDecisionResponseDtoDataResultsItem,
  TicketSpendDecisionResponseDtoDataResultsItem,
  TicketWithdrawalResponseDtoDataResultsItem
} from '~/shared/api/generated/model/request-tickets'

export type TicketResult =
  | TicketNeedDecisionResponseDtoDataResultsItem
  | TicketSpendDecisionResponseDtoDataResultsItem
  | TicketWithdrawalResponseDtoDataResultsItem

export function TicketResults({ results, labels }: { results: TicketResult[]; labels: Map<string, string> }) {
  const { t } = useTranslation('requestFlow')
  if (!results.length) return null
  return (
    <section aria-label={t('ticket.results')} className='space-y-3 border-t border-border/60 pt-5' aria-live='polite'>
      <h3 className='font-semibold'>{t('ticket.results')}</h3>
      <ul className='divide-y divide-border/50'>
        {results.map((result) => (
          <li key={result.requestId} className='flex flex-wrap items-start justify-between gap-3 py-3 text-sm'>
            <span className='min-w-0 break-words font-medium'>
              {labels.get(result.requestId) ?? t('ticket.details')}
            </span>
            <span className='min-w-0 text-right'>
              <span className='block'>
                {t(`ticket.outcomes.${result.outcome}`, { defaultValue: t('ticket.error') })}
              </span>
              {result.reason && (
                <span className='mt-1 block text-xs text-muted-foreground'>
                  {t(`ticket.resultReasons.${result.reason}`, { defaultValue: t('ticket.error') })}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
