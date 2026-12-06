import { useTranslation } from 'react-i18next'
import type { SubscriptionResponseDtoData } from '~/shared/api/generated/model/subscriptions'
import { useItFormat } from '../../shared/hooks/use-it-format'

export function SubscriptionPeriodSummary({
  subscription
}: {
  subscription: NonNullable<SubscriptionResponseDtoData>
}) {
  const { t: translate } = useTranslation('itInventory')
  const { t: catalog } = useTranslation('itCatalog')
  const { formatDate } = useItFormat()
  const unknown = translate('unknown')
  const fields = [
    [translate('vendor'), subscription.vendor.name],
    [translate('name'), subscription.workspace?.name ?? unknown],
    [catalog('status'), catalog(`enums.${subscription.status}`, { defaultValue: unknown })],
    [translate('subscriptionResponsible'), subscription.responsibleItAdmin?.fullName ?? unknown],
    [
      translate('commitment'),
      subscription.commitmentTermMonths ? translate('months', { count: subscription.commitmentTermMonths }) : unknown
    ],
    [
      translate('billing'),
      subscription.billingCycle
        ? translate(`billingValues.${subscription.billingCycle}`, { defaultValue: unknown })
        : unknown
    ],
    [translate('seatCounting'), translate(`countingValues.${subscription.seatCounting}`, { defaultValue: unknown })],
    [translate('startDate'), subscription.startDate ? formatDate(subscription.startDate) : unknown],
    [translate('renewalDate'), subscription.renewalDate ? formatDate(subscription.renewalDate) : unknown],
    [catalog('endDate'), subscription.endDate ? formatDate(subscription.endDate) : unknown]
  ]
  return (
    <dl className='grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2 lg:grid-cols-3'>
      {fields.map(([label, value]) => (
        <div key={label} className='min-w-0'>
          <dt className='text-xs text-muted-foreground'>{label}</dt>
          <dd className='mt-1 break-words text-sm'>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
