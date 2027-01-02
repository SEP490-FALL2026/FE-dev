import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { MySoftwarePageResponseDtoDataItemsItem } from '~/shared/api/generated/model/me'
import { PROVISIONING_TYPE } from '~/entities/request/enums/provisioning-type'
import { EmployeeFormStep } from '../../shared/components/employee-layout'
import { EmployeeField, EmployeeInput, employeeInputClass } from '../../shared/components/employee-api-ui'
import { EmployeeAssignmentPicker } from './employee-assignment-picker'
import type { useRequestAssignments } from '../hooks/use-request-assignments'
import type { RequestMode } from '../hooks/use-live-request-form'

export function EmployeeRequestDetailsFields({
  multiple,
  mode,
  assignments,
  assignmentId,
  selectedAssignment,
  disabled,
  partiallySent,
  invalidAssignment,
  onAssignment
}: {
  multiple: boolean
  mode: RequestMode
  assignments: ReturnType<typeof useRequestAssignments>
  assignmentId: string
  selectedAssignment?: MySoftwarePageResponseDtoDataItemsItem
  disabled: boolean
  partiallySent: boolean
  invalidAssignment: boolean
  onAssignment: (id: string) => void
}) {
  const { t } = useTranslation('employee')
  return (
    <EmployeeFormStep
      step={mode === 'group' ? 3 : mode === 'individual' ? 2 : 1}
      title={t('ui.create.detailsStep')}
      hint={multiple && mode === 'individual' ? t('multipleSoftware.reasonHint') : undefined}
    >
      <div className='grid items-start gap-5 sm:grid-cols-2'>
        {(mode === 'renewal' || mode === 'return') && (
          <EmployeeAssignmentPicker
            assignments={assignments}
            value={assignmentId}
            onChange={onAssignment}
            disabled={disabled}
            invalid={invalidAssignment}
          />
        )}
        {mode === 'renewal' && <RenewalFields key={assignmentId} assignment={selectedAssignment} />}
      </div>
      <EmployeeField label={t('reason')}>
        <textarea
          required
          name='businessReason'
          disabled={partiallySent}
          maxLength={1000}
          rows={3}
          placeholder={t('ui.placeholders.businessReason')}
          className={employeeInputClass}
        />
      </EmployeeField>
    </EmployeeFormStep>
  )
}

function RenewalFields({ assignment }: { assignment?: MySoftwarePageResponseDtoDataItemsItem }) {
  const { t } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  const [yearEnd, setYearEnd] = useState(false)
  return (
    <div className='space-y-2'>
      <EmployeeField label={t('extensionMonths')}>
        <EmployeeInput
          required={!yearEnd}
          type='number'
          name='extensionMonths'
          min={1}
          max={12}
          step={1}
          defaultValue={1}
          placeholder={t('ui.placeholders.extensionMonths')}
          disabled={!assignment || yearEnd}
        />
      </EmployeeField>
      {assignment?.provisioningType === PROVISIONING_TYPE.K1 && (
        <p className='text-xs text-muted-foreground'>{flow('termHintK1')}</p>
      )}
      {(assignment?.provisioningType === PROVISIONING_TYPE.K1 ||
        assignment?.provisioningType === PROVISIONING_TYPE.K2 ||
        assignment?.provisioningType === PROVISIONING_TYPE.K5) && (
        <label className='flex min-h-11 items-center gap-2 text-sm'>
          <input
            type='checkbox'
            name='yearEnd'
            checked={yearEnd}
            disabled={!assignment}
            onChange={(event) => setYearEnd(event.target.checked)}
          />
          {flow('yearEnd')}
        </label>
      )}
    </div>
  )
}
