import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useSubscriptionLineAdd } from '~/shared/api/generated/operations/subscription-lines'
import type { SubscriptionResponseDtoData } from '~/shared/api/generated/model/subscriptions'
import { ItFormDialog, itButtonClass } from '../../shared/components/it-form'
import { ItQueryState } from '../../shared/components/it-query-state'
import { useVendorPlans } from '../hooks/use-vendor-plans'
import { useSubscriptionLineFeedback } from '../hooks/use-subscription-line-feedback'
import { SubscriptionLineInputs } from './subscription-line-inputs'
import { isValidMoneyAmount } from '~/shared/lib/money'
import { MAX_SUBSCRIPTION_LINE_SEATS } from '../subscription-line-limits'

export function SubscriptionLineEditor({
  subscription,
  canEdit,
  onClose
}: {
  subscription: NonNullable<SubscriptionResponseDtoData>
  canEdit: boolean
  onClose: () => void
}) {
  const { t } = useTranslation('itInventory')
  const [version, setVersion] = useState(subscription.updatedAt)
  const changed = version !== subscription.updatedAt
  const plans = useVendorPlans(subscription.vendor.id)
  const feedback = useSubscriptionLineFeedback(subscription.id, undefined, onClose)
  const mutation = useSubscriptionLineAdd({ mutation: { ...feedback, retry: false } })
  const valid =
    canEdit &&
    !changed &&
    subscription.status === 'ACTIVE' &&
    subscription.lines.length < 20 &&
    plans.isSuccess &&
    !plans.isFetching
  return (
    <ItFormDialog
      wide
      title={t('addLine')}
      pending={mutation.isPending}
      submitDisabled={!valid}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || mutation.isPending) return
        const form = new FormData(event.currentTarget)
        const planId = String(form.get('linePlanId') ?? '')
        const amount = String(form.get('lineAmount') ?? '')
        const minimum = String(form.get('lineMinimum') ?? '')
        if (
          !plans.data?.some((plan) => plan.id === planId) ||
          subscription.lines.some((line) => line.plan.id === planId && !line.closedOn) ||
          !/^\d+$/.test(amount) ||
          !isValidMoneyAmount(amount) ||
          (minimum !== '' &&
            (!/^\d+$/.test(minimum) || Number(minimum) < 1 || Number(minimum) > MAX_SUBSCRIPTION_LINE_SEATS))
        )
          return
        mutation.mutate({
          id: subscription.id,
          data: {
            planId,
            monthlyUnitPrice: { amount, currency: 'VND' },
            expectedUpdatedAt: version,
            ...(minimum ? { minimumSeats: Number(minimum) } : {})
          }
        })
      }}
    >
      {changed && (
        <div role='status'>
          <p>{t('remoteChanged')}</p>
          <button type='button' className={itButtonClass} onClick={() => setVersion(subscription.updatedAt)}>
            {t('reload')}
          </button>
        </div>
      )}
      <ItQueryState query={plans}>
        {plans.data && (
          <SubscriptionLineInputs
            plans={plans.data}
            excluded={subscription.lines.filter((line) => !line.closedOn).map((line) => line.plan.id)}
          />
        )}
      </ItQueryState>
    </ItFormDialog>
  )
}
