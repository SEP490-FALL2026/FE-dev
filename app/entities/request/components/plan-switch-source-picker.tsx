import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PreviewResponseDtoDataPreviewOtherPlansHeldItem } from '~/shared/api/generated/model/access-requests'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { formatMoney } from '~/shared/lib/money'

export function PlanSwitchSourcePicker({
  plans,
  value,
  disabled,
  onChange
}: {
  plans: readonly PreviewResponseDtoDataPreviewOtherPlansHeldItem[]
  value?: string
  disabled: boolean
  onChange: (assignmentId: string) => void
}) {
  const { t: translate, i18n } = useTranslation('requestFlow')
  const { formatDate } = useWorkspaceFormat()
  const groupName = useId()
  const [selection, setSelection] = useState('')
  const selected =
    plans.find((plan) => plan.assignmentId === (selection || value)) ?? (plans.length === 1 ? plans[0] : undefined)
  if (!plans.length) return null
  return (
    <fieldset disabled={disabled} className='min-w-0 space-y-3 rounded-lg border border-border bg-surface p-4'>
      <legend className='px-1 text-sm font-semibold'>{translate('planSwitch.source')}</legend>
      <p className='text-sm leading-relaxed text-muted-foreground'>{translate('planSwitch.hint')}</p>
      <div className='divide-y divide-border/50'>
        {plans.map((plan) => (
          <label key={plan.assignmentId} className='flex min-h-11 min-w-0 items-start gap-3 py-3'>
            <input
              type='radio'
              name={groupName}
              className='mt-1 shrink-0'
              value={plan.assignmentId}
              checked={selected?.assignmentId === plan.assignmentId}
              disabled={disabled}
              onChange={() => {
                setSelection(plan.assignmentId)
                onChange('')
              }}
            />
            <span className='min-w-0 flex-1 space-y-1 text-sm'>
              <span className='block truncate font-medium' title={plan.planName}>
                {plan.planName}
              </span>
              <span className='flex flex-wrap justify-between gap-2 text-xs text-muted-foreground'>
                {plan.monthlyPrice && (
                  <span className='font-mono tabular-nums'>{formatMoney(plan.monthlyPrice, i18n.language)}</span>
                )}
                {plan.paidThroughOn && (
                  <span>{translate('planSwitch.paidThrough', { date: formatDate(plan.paidThroughOn) })}</span>
                )}
              </span>
              {plan.revocationUnderWay && (
                <span className='block text-warning-ink'>{translate('planSwitch.revoking')}</span>
              )}
            </span>
          </label>
        ))}
      </div>
      {selected && (
        <label className='flex min-h-11 items-start gap-3 text-sm'>
          <input
            type='checkbox'
            className='mt-1 shrink-0'
            checked={value === selected.assignmentId}
            onChange={(event) => onChange(event.target.checked ? selected.assignmentId : '')}
          />
          <span>{translate('planSwitch.confirmReplacement', { name: selected.planName })}</span>
        </label>
      )}
      {!!value && <p className='text-xs text-muted-foreground'>{translate('planSwitch.recheck')}</p>}
    </fieldset>
  )
}
