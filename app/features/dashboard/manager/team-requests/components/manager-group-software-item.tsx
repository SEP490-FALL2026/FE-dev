import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Trash2 } from 'lucide-react'
import { TermMonthsField } from '~/entities/request/components/term-months-field'
import { ManagerCatalogPicker, type ManagerCatalogPlan } from '../../shared/components/manager-catalog-picker'
import { ManagerButton, managerInputClass } from '../../shared/components/manager-api-ui'

export type GroupSoftwareSelection = { plan: ManagerCatalogPlan | null; termMonths?: number }

export function ManagerGroupSoftwareItem({
  rowKey,
  position,
  disabled,
  onChange,
  onRemove
}: {
  rowKey: number
  position: number
  disabled: boolean
  onChange: (key: number, value: GroupSoftwareSelection) => void
  onRemove?: () => void
}) {
  const { t: translate } = useTranslation('manager')
  const [plan, setPlan] = useState<ManagerCatalogPlan | null>(null)
  const [termMonths, setTermMonths] = useState<number>()
  const planId = useRef('')
  const selectPlan = useCallback((next: ManagerCatalogPlan | null) => {
    if (planId.current !== (next?.id ?? '')) setTermMonths(undefined)
    planId.current = next?.id ?? ''
    setPlan(next)
  }, [])
  useEffect(() => onChange(rowKey, { plan, termMonths }), [rowKey, plan, termMonths, onChange])
  return (
    <fieldset
      disabled={disabled}
      className={`min-w-0 space-y-4 ${position > 1 ? 'border-t border-border/60 pt-5' : ''}`}
    >
      <legend className='sr-only'>{translate('groupSoftware.item', { position })}</legend>
      {position > 1 && (
        <div className='flex items-center justify-between gap-3'>
          <h4 className='font-medium'>{translate('groupSoftware.item', { position })}</h4>
          <ManagerButton
            disabled={disabled}
            aria-label={translate('groupSoftware.remove', { position })}
            onClick={onRemove}
          >
            <Trash2 aria-hidden strokeWidth={1.5} className='size-4' />
            {translate('groupSoftware.removeButton')}
          </ManagerButton>
        </div>
      )}
      <ManagerCatalogPicker
        heading={
          position === 1 ? (
            <h3 className='section-accent text-sm font-semibold'>{translate('ui.create.softwareStep')}</h3>
          ) : undefined
        }
        value={plan}
        onChange={selectPlan}
        disabled={disabled}
        initialPlanId={position === 1 ? undefined : ''}
      />
      <div className='grid gap-4 empty:hidden sm:grid-cols-2'>
        <TermMonthsField
          allowLongTerm={false}
          key={plan?.id ?? 'none'}
          subject={plan?.provisioningType}
          name={position === 1 ? 'termMonths' : `software-term-${rowKey}`}
          inputClassName={managerInputClass}
          onChange={setTermMonths}
        />
      </div>
    </fieldset>
  )
}
