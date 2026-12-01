import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Trash2 } from 'lucide-react'
import { TermMonthsField } from '~/entities/request/components/term-months-field'
import { termRule } from '~/entities/request/term-months'
import { EmployeeButton, employeeInputClass } from '../../shared/components/employee-api-ui'
import { useEmployeeCatalogSelection } from '../hooks/use-employee-catalog-selection'
import { EmployeeCatalogPicker } from './employee-catalog-picker'
import { EmployeeCatalogPlanDetails } from './employee-catalog-plan-details'

export type AdditionalSoftware = {
  planId: string
  termMonths?: number
  ready: boolean
  canSubmit: boolean
  costsMoney: boolean
  termAsked: boolean
}

export function EmployeeAdditionalSoftware({
  rowKey,
  position,
  disabled,
  onChange,
  onRemove
}: {
  rowKey: number
  position: number
  disabled: boolean
  onChange: (key: number, value: AdditionalSoftware) => void
  onRemove: () => void
}) {
  const { t: translate } = useTranslation('employee')
  const selection = useEmployeeCatalogSelection()
  const [termMonths, setTermMonths] = useState<number>()
  const { plan, ready, canSubmit } = selection
  useEffect(() => {
    onChange(rowKey, {
      planId: plan?.id ?? '',
      termMonths,
      ready,
      canSubmit,
      costsMoney: plan?.costsMoney === true,
      termAsked: termRule(plan?.provisioningType).asked
    })
  }, [rowKey, plan?.id, plan?.costsMoney, plan?.provisioningType, termMonths, ready, canSubmit, onChange])
  return (
    <fieldset disabled={disabled} className='min-w-0 space-y-4 border-t border-border/60 pt-5'>
      <legend className='sr-only'>{translate('multipleSoftware.item', { position })}</legend>
      <div className='flex items-center justify-between gap-3'>
        <h3 className='font-semibold'>{translate('multipleSoftware.item', { position })}</h3>
        <EmployeeButton
          aria-label={translate('multipleSoftware.remove', { position })}
          onClick={onRemove}
          disabled={disabled}
        >
          <Trash2 aria-hidden strokeWidth={1.5} className='size-4' />
          {translate('multipleSoftware.removeButton')}
        </EmployeeButton>
      </div>
      <EmployeeCatalogPicker
        value={plan}
        disabled={disabled}
        onSelectPlanId={(id) => {
          setTermMonths(undefined)
          selection.setPlanId(id)
        }}
        onChange={(next) => {
          setTermMonths(undefined)
          selection.setPlan(next)
        }}
      />
      <EmployeeCatalogPlanDetails selection={selection} />
      <div className='grid items-start gap-5 sm:grid-cols-2'>
        <TermMonthsField
          allowLongTerm={false}
          key={plan?.id ?? 'none'}
          subject={plan?.provisioningType}
          name={`software-term-${rowKey}`}
          inputClassName={employeeInputClass}
          placeholder={translate('ui.placeholders.termMonths')}
          onChange={setTermMonths}
        />
      </div>
    </fieldset>
  )
}
