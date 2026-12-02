import { isAxiosError } from 'axios'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from '../../../dashboard-ui'
import { ApprovalsButton, approvalsInputClass } from '../../shared/components/approvals-ui'

export interface SpendCrossCheckMismatch {
  requestId?: string
  employeeId?: string
  personName?: string
  requestLabel?: string
  questionCode: string
  factCode?: string
  heldPlanName?: string
  heldPlans?: { planName?: string; applicationName?: string }[]
  groupName?: string
}

export function readSpendCrossCheck(error: unknown): SpendCrossCheckMismatch[] | null {
  if (!isAxiosError(error)) return null
  const failure = error.response?.data?.error
  if (failure?.code !== 'POLICY.CROSS_CHECK_UNCONFIRMED' || !Array.isArray(failure.details?.mismatches)) return null
  const items: unknown[] = failure.details.mismatches
  if (
    !items.length ||
    items.some(
      (item) => !item || typeof item !== 'object' || !('questionCode' in item) || typeof item.questionCode !== 'string'
    )
  )
    return null
  return items as SpendCrossCheckMismatch[]
}

export function SpendCrossCheckDialog({
  items,
  busy,
  onClose,
  onConfirm
}: {
  items: SpendCrossCheckMismatch[]
  busy: boolean
  onClose: () => void
  onConfirm: (notes: string[]) => void
}) {
  const { t: translate } = useTranslation('approvalsSpend')
  const [prevItems, setPrevItems] = useState(items)
  const [checked, setChecked] = useState<boolean[]>(() => items.map(() => false))
  const [notes, setNotes] = useState<string[]>(() => items.map(() => ''))

  if (prevItems !== items) {
    setPrevItems(items)
    setChecked(items.map(() => false))
    setNotes(items.map(() => ''))
  }

  const formatHeldPlan = (item: SpendCrossCheckMismatch) => {
    if (item.heldPlanName) return item.heldPlanName
    const list = item.heldPlans
      ?.map((plan) => [plan.applicationName, plan.planName].filter(Boolean).join(' · '))
      .filter(Boolean)
      .join(', ')
    return list || translate('unavailable')
  }

  return (
    <Dialog
      presentation='sheet'
      title={translate('crossCheck.title')}
      hint={translate('crossCheck.hint')}
      onClose={() => {
        if (!busy) onClose()
      }}
    >
      <div className='space-y-4'>
        {items.map((item, index) => (
          <div
            key={`${item.employeeId ?? item.requestId ?? ''}-${item.questionCode}-${index}`}
            className='space-y-2 border-b border-border/50 pb-4'
          >
            {item.requestLabel && <p className='text-sm font-semibold'>{item.requestLabel}</p>}
            {item.personName && <p className='text-sm font-medium'>{item.personName}</p>}
            <p className='text-sm'>
              {translate('crossCheck.details', {
                plan: formatHeldPlan(item),
                group: item.groupName ?? translate('unavailable'),
                question: item.questionCode
              })}
            </p>
            <label className='flex min-h-11 items-center gap-2 text-sm'>
              <input
                type='checkbox'
                className='size-4 accent-primary'
                disabled={busy}
                checked={checked[index]}
                onChange={(event) =>
                  setChecked((previous) =>
                    previous.map((value, position) => (position === index ? event.target.checked : value))
                  )
                }
              />
              {translate('crossCheck.confirm')}
            </label>
            <label className='block space-y-1 text-sm'>
              <span>{translate('crossCheck.note')}</span>
              <textarea
                rows={2}
                className={approvalsInputClass}
                disabled={busy}
                maxLength={500}
                value={notes[index]}
                onChange={(event) =>
                  setNotes((previous) =>
                    previous.map((value, position) => (position === index ? event.target.value : value))
                  )
                }
              />
            </label>
          </div>
        ))}
        <div className='flex justify-end gap-3'>
          <ApprovalsButton disabled={busy} onClick={onClose}>
            {translate('crossCheck.cancel')}
          </ApprovalsButton>
          <ApprovalsButton
            variant='primary'
            pending={busy}
            disabled={busy || !checked.every(Boolean)}
            onClick={() => onConfirm(notes)}
          >
            {translate('crossCheck.submit')}
          </ApprovalsButton>
        </div>
      </div>
    </Dialog>
  )
}
