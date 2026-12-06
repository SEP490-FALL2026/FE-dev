import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PlanPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/plans'
import { MoneyInput } from '~/shared/ui/money-input'
import { ItField, itInputClass, itButtonClass } from '../../shared/components/it-form'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { MAX_SUBSCRIPTION_LINE_SEATS } from '../subscription-line-limits'

export function SubscriptionLineInputs({
  plans,
  multiple = false,
  excluded = []
}: {
  plans: PlanPageResponseDtoDataItemsItem[]
  multiple?: boolean
  excluded?: string[]
}) {
  const { t } = useTranslation('itInventory')
  const [rows, setRows] = useState([{ key: 0, planId: '', amount: '' }])
  return (
    <section className='space-y-3'>
      {rows.map((row, index) => (
        <fieldset key={row.key} className='grid gap-3 rounded-md border border-border p-3 sm:grid-cols-2'>
          <legend>{t('lineNumber', { count: index + 1 })}</legend>
          <ItChoiceSelect
            label={t('plan')}
            name='linePlanId'
            required
            value={row.planId}
            options={plans
              .filter(
                (plan) =>
                  !excluded.includes(plan.id) &&
                  (plan.id === row.planId || !rows.some((item) => item.planId === plan.id))
              )
              .map((plan) => ({ value: plan.id, label: `${plan.applicationName} · ${plan.name}` }))}
            onChange={(planId) =>
              setRows((previous) => previous.map((item) => (item.key === row.key ? { ...item, planId } : item)))
            }
          />
          <ItField label={t('price')}>
            <MoneyInput
              required
              inputMode='numeric'
              maxLength={13}
              value={row.amount}
              onValueChange={(amount) =>
                setRows((previous) => previous.map((item) => (item.key === row.key ? { ...item, amount } : item)))
              }
              className={itInputClass}
            />
          </ItField>
          <input type='hidden' name='lineAmount' value={row.amount} />
          {multiple && (
            <ItField label={t('quantity')}>
              <input
                name='lineQuantity'
                required
                type='number'
                min={0}
                max={MAX_SUBSCRIPTION_LINE_SEATS}
                step={1}
                className={itInputClass}
              />
            </ItField>
          )}
          <ItField label={t('minimum')}>
            <input
              name='lineMinimum'
              type='number'
              min={1}
              max={MAX_SUBSCRIPTION_LINE_SEATS}
              step={1}
              className={itInputClass}
            />
          </ItField>
          {multiple && rows.length > 1 && (
            <button
              type='button'
              className={itButtonClass}
              onClick={() => setRows((previous) => previous.filter((item) => item.key !== row.key))}
            >
              {t('removeLine')}
            </button>
          )}
        </fieldset>
      ))}
      {multiple && rows.length < 20 && (
        <button
          type='button'
          className={itButtonClass}
          onClick={() =>
            setRows((previous) => [
              ...previous,
              { key: Math.max(...previous.map((item) => item.key)) + 1, planId: '', amount: '' }
            ])
          }
        >
          {t('addLine')}
        </button>
      )}
    </section>
  )
}
