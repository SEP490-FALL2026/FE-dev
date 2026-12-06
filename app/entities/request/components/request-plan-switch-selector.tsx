import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PreviewResponseDtoDataPreview } from '~/shared/api/generated/model/access-requests'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
const inputClass =
  'min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary md:min-h-10 md:text-sm'
const buttonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border/80 bg-surface px-4 py-2 text-sm font-medium transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50'

export function RequestPlanSwitchSelector({
  preview,
  source,
  disabled,
  onConfirm,
  onSelectionChange
}: {
  preview: PreviewResponseDtoDataPreview
  source?: string
  disabled: boolean
  onConfirm: (assignmentId: string) => void
  onSelectionChange: () => void
}) {
  const { t: translate } = useTranslation('requestFlow')
  const { formatDate } = useWorkspaceFormat()
  const id = useId()
  const held = preview.otherPlansHeld ?? []
  const [selected, setSelected] = useState(source ?? (held.length === 1 ? held[0].assignmentId : ''))
  if (!held.length) return null
  const chosen = held.find((item) => item.assignmentId === selected)
  const confirmed = !!source && source === chosen?.assignmentId
  return (
    <fieldset disabled={disabled} className='min-w-0 space-y-3 border-t border-border/60 pt-4'>
      <legend className='sr-only'>{translate('planSwitch.title')}</legend>
      <label htmlFor={id} className='block text-sm font-medium'>
        {translate('planSwitch.select')}
      </label>
      <select
        id={id}
        className={inputClass}
        value={chosen ? selected : ''}
        onChange={(event) => {
          setSelected(event.target.value)
          onSelectionChange()
        }}
      >
        <option value=''>{translate('planSwitch.selectPlaceholder')}</option>
        {held.map((item) => (
          <option key={item.assignmentId} value={item.assignmentId}>
            {item.planName}
          </option>
        ))}
      </select>
      {chosen && (
        <div className='space-y-2 text-sm text-muted-foreground'>
          <p>{translate('planSwitch.confirmHint', { name: chosen.planName })}</p>
          {chosen.paidThroughOn && (
            <p>{translate('planSwitch.paidThrough', { date: formatDate(chosen.paidThroughOn) })}</p>
          )}
          {chosen.revocationUnderWay && <p>{translate('planSwitch.revocationUnderWay')}</p>}
        </div>
      )}
      {confirmed && !preview.canSubmit && !preview.limits.refusal && (
        <p className='text-sm text-warning-ink'>{translate('planSwitch.selectionUnavailable')}</p>
      )}
      <button
        type='button'
        className={buttonClass}
        disabled={!chosen || disabled}
        onClick={() => chosen && onConfirm(chosen.assignmentId)}
      >
        {translate(confirmed ? 'planSwitch.refresh' : 'planSwitch.confirm')}
      </button>
    </fieldset>
  )
}
