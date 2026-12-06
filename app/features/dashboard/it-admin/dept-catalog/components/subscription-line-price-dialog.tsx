import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionLineUpdate } from '~/shared/api/generated/operations/subscription-lines'
import type {
  SubscriptionResponseDtoData,
  SubscriptionResponseDtoDataLinesItem
} from '~/shared/api/generated/model/subscriptions'
import { ItField, ItFormDialog, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { useSubscriptionLineFeedback } from '../hooks/use-subscription-line-feedback'
import { isValidMoneyAmount } from '~/shared/lib/money'
import { MoneyInput } from '~/shared/ui/money-input'

export function SubscriptionLinePriceDialog({
  subscription,
  line,
  canEdit,
  onClose
}: {
  subscription: NonNullable<SubscriptionResponseDtoData>
  line: SubscriptionResponseDtoDataLinesItem
  canEdit: boolean
  onClose: () => void
}) {
  const { t: translate } = useTranslation('itInventory')
  const [version, setVersion] = useState(line.updatedAt)
  const [amount, setAmount] = useState(line.monthlyUnitPrice.amount)
  const [minimumSeats, setMinimumSeats] = useState(line.minimumSeats === null ? '' : String(line.minimumSeats))
  const changed = version !== line.updatedAt
  const feedback = useSubscriptionLineFeedback(subscription.id, line.id, onClose)
  const mutation = useSubscriptionLineUpdate({ mutation: { ...feedback, retry: false } })

  const amountValid = /^\d+$/.test(amount.trim()) && isValidMoneyAmount(amount.trim())
  const parsedMin = minimumSeats.trim() ? Number(minimumSeats.trim()) : null
  const minValid = parsedMin === null || (Number.isInteger(parsedMin) && parsedMin >= 1 && parsedMin <= 1_000_000)
  const valid =
    canEdit &&
    !changed &&
    !line.closedOn &&
    (subscription.status === 'ACTIVE' || subscription.status === 'DRAFT') &&
    Boolean(version) &&
    amountValid &&
    minValid

  return (
    <ItFormDialog
      title={translate('linePrice')}
      pending={mutation.isPending}
      submitDisabled={!valid}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || mutation.isPending) return
        mutation.mutate({
          id: line.id,
          data: {
            monthlyUnitPrice: { amount: amount.trim(), currency: 'VND' },
            minimumSeats: parsedMin,
            expectedUpdatedAt: version
          }
        })
      }}
    >
      <p className='text-sm text-muted-foreground'>{line.plan.name}</p>
      {changed && (
        <div role='status' className='space-y-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm'>
          <p>{translate('remoteChanged')}</p>
          <button
            type='button'
            className={itButtonClass}
            onClick={() => {
              setVersion(line.updatedAt)
              setAmount(line.monthlyUnitPrice.amount)
              setMinimumSeats(line.minimumSeats === null ? '' : String(line.minimumSeats))
            }}
          >
            {translate('reload')}
          </button>
        </div>
      )}
      <ItField label={translate('price')} required>
        <MoneyInput
          required
          inputMode='numeric'
          maxLength={13}
          placeholder={translate('placeholders.price')}
          value={amount}
          onValueChange={setAmount}
          className={itInputClass}
        />
      </ItField>
      <ItField label={translate('minimum')}>
        <input
          name='lineMinimumSeats'
          type='number'
          min={1}
          max={1_000_000}
          step={1}
          placeholder={translate('placeholders.minimum')}
          value={minimumSeats}
          onChange={(event) => setMinimumSeats(event.target.value)}
          className={itInputClass}
        />
      </ItField>
    </ItFormDialog>
  )
}
