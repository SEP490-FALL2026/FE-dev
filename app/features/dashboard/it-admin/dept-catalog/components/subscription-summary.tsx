import { HandoverIdentifier } from './handover-identifier'
import { useTranslation } from 'react-i18next'
import type { SubscriptionPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/subscriptions'
import { useSubscriptionGet } from '~/shared/api/generated/operations/subscriptions/subscription-get'
import { useItFormat } from '../../shared/hooks/use-it-format'
import { ItQueryState } from '../../shared/components/it-query-state'

export function SubscriptionSummary({
  subscription,
  onOpen
}: {
  subscription: SubscriptionPageResponseDtoDataItemsItem
  onOpen: (id: string) => void
}) {
  const { t: translate } = useTranslation('itInventory')
  const { t: catalog } = useTranslation('itCatalog')
  const { formatDate } = useItFormat()
  const multiple = subscription.lineCount > 1
  const detail = useSubscriptionGet(subscription.id, { query: { enabled: multiple, staleTime: 30_000 } })
  const names = multiple
    ? detail.data?.data?.lines.map((line) => line.plan.name).join(' · ')
    : `${subscription.applicationName} · ${subscription.planName}`
  return (
    <article className='min-w-0 space-y-2 py-3'>
      <button
        type='button'
        className='min-h-11 w-full break-words rounded-md text-left text-sm font-semibold text-primary-ink hover:underline focus-visible:outline-2 focus-visible:outline-primary'
        onClick={() => onOpen(subscription.id)}
      >
        {names || translate('subscription')}
      </button>
      {multiple && <ItQueryState query={detail}>{null}</ItQueryState>}
      <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground'>
        <span>{catalog(`enums.${subscription.status}`, { defaultValue: translate('unknown') })}</span>
        <span className='font-mono tabular-nums'>
          {translate('subscriptionPeriod', {
            start: subscription.startDate ? formatDate(subscription.startDate) : translate('unknown'),
            end:
              subscription.renewalDate || subscription.endDate
                ? formatDate(subscription.renewalDate ?? subscription.endDate ?? '')
                : translate('unknown')
          })}
        </span>
      </div>
      <HandoverIdentifier kind='subscription' id={subscription.id} />
    </article>
  )
}
