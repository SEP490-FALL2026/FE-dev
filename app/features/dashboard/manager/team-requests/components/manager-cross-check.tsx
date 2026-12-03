import type { CrossCheckMismatch } from '../hooks/need-cross-check'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from '../../../dashboard-ui'
import { ManagerButton, managerInputClass } from '../../shared/components/manager-api-ui'

export function ManagerCrossCheck({
  items,
  busy,
  onClose,
  onConfirm
}: {
  items: CrossCheckMismatch[]
  busy: boolean
  onClose: () => void
  onConfirm: (notes: string[]) => void
}) {
  const { t: translate } = useTranslation('manager')
  const [checked, setChecked] = useState<boolean[]>(items.map(() => false))
  const [notes, setNotes] = useState<string[]>(items.map(() => ''))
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
            key={`${item.employeeId ?? item.requestId}-${item.questionCode}-${index}`}
            className='space-y-2 border-b border-border/50 pb-4'
          >
            <p className='text-sm'>
              {translate('crossCheck.details', {
                plan: item.heldPlans?.length
                  ? item.heldPlans.map((plan) => plan.planName).join(', ')
                  : (item.heldPlanName ?? translate('notReported')),
                group: item.groupName ?? translate('notReported'),
                question: item.questionCode
              })}
            </p>
            {item.requestName && <p className='text-sm font-medium'>{item.requestName}</p>}
            {!item.requestName && !item.personName && (item.employeeId || item.requestId) && (
              <p className='text-sm font-medium [overflow-wrap:anywhere]'>{item.employeeId ?? item.requestId}</p>
            )}
            {item.personName && <p className='text-sm font-medium'>{item.personName}</p>}
            <label className='flex min-h-11 items-center gap-2 text-sm'>
              <input
                type='checkbox'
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
            <label className='block text-sm'>
              {translate('crossCheck.note')}
              <textarea
                className={managerInputClass}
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
          <ManagerButton disabled={busy} onClick={onClose}>
            {translate('cancel')}
          </ManagerButton>
          <ManagerButton
            primary
            busy={busy}
            disabled={busy || !checked.every(Boolean)}
            onClick={() => onConfirm(notes)}
          >
            {translate('crossCheck.submit')}
          </ManagerButton>
        </div>
      </div>
    </Dialog>
  )
}
