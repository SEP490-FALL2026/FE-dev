import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { EmployeeDetailResponseDtoData } from '~/shared/api/generated/model/employees'
import { useEmployeeFirstPlacement } from '~/shared/api/generated/operations/employees/employee-first-placement'
import { useEmployeeFirstPlacementCorrect } from '~/shared/api/generated/operations/employees/employee-first-placement-correct'
import { getEmployeeListQueryKey } from '~/shared/api/generated/operations/employees/employee-list'
import { getEmployeeGetQueryKey } from '~/shared/api/generated/operations/employees/employee-get'
import { AdminField, AdminFormDialog, adminInputClass } from '../../shared/components/admin-form'
import { DepartmentLookup } from '../../shared/components/department-lookup'
import { value } from '../../shared/components/personnel-form'
import { usePersonnelMutationFeedback } from '../../shared/hooks/use-personnel-mutation-feedback'
import { getAdminError } from '../../shared/hooks/admin-errors'
import { organizationToday } from '../../shared/organization-today'

export function EmployeePlacementForm({
  employee,
  blocked,
  correction = false,
  onClose
}: {
  employee: NonNullable<EmployeeDetailResponseDtoData>
  blocked: boolean
  correction?: boolean
  onClose: () => void
}) {
  const { t: translate } = useTranslation('adminPersonnel')
  const [dateError, setDateError] = useState(false)
  const [noChanges, setNoChanges] = useState(false)
  const today = organizationToday()
  const minimumDate = employee.hireDate > today ? employee.hireDate : today
  const dateErrorId = useId()
  const feedback = usePersonnelMutationFeedback(
    [getEmployeeListQueryKey(), getEmployeeGetQueryKey(employee.id)],
    onClose
  )
  const mutationOptions = {
    ...feedback,
    retry: false as const,
    onError: async (error: unknown) => {
      await feedback.onError(error)
      const failure = getAdminError(error)
      if (failure.code === 'EMPLOYEE.DATE_INVALID') setDateError(true)
    }
  }
  const mutation = useEmployeeFirstPlacement({ mutation: mutationOptions })
  const correct = useEmployeeFirstPlacementCorrect({ mutation: mutationOptions })
  const pending = mutation.isPending || correct.isPending
  const originalDate = employee.placements[0]?.validFrom
  return (
    <AdminFormDialog
      title={translate(correction ? 'directory.correctPlacement' : 'directory.place')}
      pending={pending}
      onClose={onClose}
      submitDisabled={blocked}
      submitLabel={correction ? undefined : translate('directory.place')}
      onSubmit={(event) => {
        event.preventDefault()
        if (pending || blocked) return
        const values = new FormData(event.currentTarget)
        const effectiveFrom = value(values, 'effectiveFrom')
        if (effectiveFrom < minimumDate) {
          setDateError(true)
          return
        }
        setDateError(false)
        const departmentId = value(values, 'departmentId')
        if (correction) {
          const changedDepartment = departmentId !== employee.department?.id
          const changedDate = effectiveFrom !== originalDate
          if (!changedDepartment && !changedDate) {
            setNoChanges(true)
            return
          }
          correct.mutate({
            id: employee.id,
            data: {
              ...(changedDepartment ? { departmentId } : {}),
              ...(changedDate ? { effectiveFrom } : {}),
              reason: value(values, 'reason')
            }
          })
        } else mutation.mutate({ id: employee.id, data: { departmentId, effectiveFrom } })
      }}
    >
      <p title={employee.fullName} className='truncate font-medium'>
        {employee.fullName}
      </p>
      <p className='text-sm text-muted-foreground'>
        {translate(correction ? 'directory.correctionHelp' : 'directory.placementHelp')}
      </p>
      <AdminField label={translate('fields.departmentId')} required description={translate('fieldHelp.departmentId')}>
        <DepartmentLookup
          name='departmentId'
          initial={correction ? employee.department?.id : undefined}
          initialLabel={correction ? employee.department?.name : undefined}
        />
      </AdminField>
      <AdminField label={translate('directory.effectiveFrom')} description={translate('fieldHelp.effectiveFrom')}>
        <input
          aria-label={translate('directory.effectiveFrom')}
          name='effectiveFrom'
          type='date'
          min={minimumDate}
          defaultValue={correction ? originalDate : undefined}
          required
          className={adminInputClass}
          aria-invalid={dateError}
          aria-describedby={dateErrorId}
          onChange={() => setDateError(false)}
        />
      </AdminField>
      {correction && (
        <AdminField label={translate('fields.reason')} required>
          <textarea name='reason' required minLength={1} maxLength={500} className={adminInputClass} />
        </AdminField>
      )}
      {noChanges && (
        <p role='alert' className='text-sm text-danger'>
          {translate('directory.placementNoChanges')}
        </p>
      )}
      <p id={dateErrorId} aria-live='polite' className='min-h-5 text-xs text-danger'>
        {dateError ? translate('directory.placementDateInvalid') : null}
      </p>
    </AdminFormDialog>
  )
}
