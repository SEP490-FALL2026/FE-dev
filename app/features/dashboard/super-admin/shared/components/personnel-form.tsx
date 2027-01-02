import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { RecordNoticeBodyDto } from '~/shared/api/generated/model/personnel-notices'
import { AdminField, AdminFormDialog, adminInputClass } from './admin-form'
import { EmployeeLookup } from './employee-lookup'
import { DepartmentLookup } from './department-lookup'
import { EmployeeDepartmentSelect } from './employee-department-select'
import { NoticeEventLookup, type NoticeEventSource } from './notice-event-lookup'
import { AdminSelect } from './admin-select'
import { SuccessorCandidatePicker } from './successor-candidate-picker'
import { organizationToday } from '~/shared/lib/organization-today'
import { useDepartmentSuccessorCandidatesList } from '~/shared/api/generated/operations/departments/department-successor-candidates-list'

export interface PersonnelField {
  name: string
  type?: 'text' | 'date' | 'email' | 'uuid' | 'checkbox'
  optional?: boolean
  optionalWhenChecked?: string
  fixed?: boolean
  options?: readonly string[]
  initial?: string
  initialLabel?: string
  maxLength?: number
  minLength?: number
  pattern?: string
  eventSource?: NoticeEventSource
  employeeId?: string
  description?: string
}
export const basisFields: PersonnelField[] = [
  { name: 'type', options: ['HR_DECISION', 'APPROVED_APPLICATION', 'WRITTEN_DIRECTIVE'] },
  { name: 'reference', maxLength: 200 },
  { name: 'issuer', maxLength: 200 },
  { name: 'issuedOn', type: 'date' }
]
export const uuidPattern = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'
export function readBasis(values: FormData): RecordNoticeBodyDto['grounds'] {
  const type = value(values, 'type')
  if (type !== 'HR_DECISION' && type !== 'APPROVED_APPLICATION' && type !== 'WRITTEN_DIRECTIVE') {
    throw new Error('Invalid personnel grounds type')
  }
  return {
    type,
    reference: value(values, 'reference'),
    issuer: value(values, 'issuer'),
    issuedOn: value(values, 'issuedOn')
  }
}
export function value(values: FormData, key: string) {
  return String(values.get(key) ?? '').trim()
}
export function readSuccessor(values: FormData) {
  const employeeId = value(values, 'successorEmployeeId')
  return employeeId
    ? { kind: 'EMPLOYEE' as const, employeeId }
    : values.get('noSuccessor')
      ? { kind: 'NONE' as const }
      : undefined
}
export const successorFields: PersonnelField[] = [{ name: 'successorEmployeeId', type: 'uuid', optional: true }]

export function PersonnelForm({
  title,
  fields,
  errors = {},
  basis = false,
  basisNote,
  pending,
  page,
  onClose,
  onSubmit,
  children,
  submitLabel,
  cancelLabel,
  successorContext
}: {
  title: string
  fields: PersonnelField[]
  errors?: Readonly<Record<string, string>>
  basis?: boolean | 'note'
  basisNote?: string
  pending: boolean
  page?: boolean
  onClose: () => void
  onSubmit: (values: FormData) => void
  children?: ReactNode
  submitLabel?: string
  cancelLabel?: string
  successorContext?: {
    departmentId: string
    employeeId: string
    dateField: string
    blockNowField?: string
    dayAfter?: boolean
    optional?: boolean
  }
}) {
  const { t: translate } = useTranslation('adminPersonnel')
  const [validation, setValidation] = useState(false)
  const [departmentReady, setDepartmentReady] = useState(false)
  const [checkedFields, setCheckedFields] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      fields
        .filter(
          (field) =>
            field.type === 'checkbox' && (field.initial === 'true' || field.initial === 'on' || Boolean(field.initial))
        )
        .map((field) => [field.name, true])
    )
  )
  const [employmentType, setEmploymentType] = useState(
    fields.find((field) => field.name === 'employmentType')?.initial ?? ''
  )
  const [dates, setDates] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      fields.filter((field) => field.type === 'date').map((field) => [field.name, field.initial ?? ''])
    )
  )
  const eventDate =
    successorContext?.blockNowField && checkedFields[successorContext.blockNowField]
      ? organizationToday()
      : (dates[successorContext?.dateField ?? ''] ?? '')
  const nextDay = /^\d{4}-\d{2}-\d{2}$/.test(eventDate) ? new Date(`${eventDate}T00:00:00Z`) : null
  if (nextDay && !Number.isNaN(nextDay.valueOf())) nextDay.setUTCDate(nextDay.getUTCDate() + 1)
  const successorDate =
    successorContext?.dayAfter && nextDay && !Number.isNaN(nextDay.valueOf())
      ? nextDay.toISOString().slice(0, 10)
      : eventDate
  const successorQuery = useDepartmentSuccessorCandidatesList(
    successorContext?.departmentId ?? '',
    { leavingEmployeeId: successorContext?.employeeId ?? '', on: successorDate },
    { query: { enabled: Boolean(successorContext && successorDate), retry: false } }
  )
  const successorReady =
    !successorContext ||
    !successorDate ||
    (successorQuery.isSuccess &&
      Boolean(successorQuery.data?.data) &&
      (!successorQuery.data?.data?.required ||
        successorContext.optional ||
        successorQuery.data.data.candidates.length > 0))
  return (
    <AdminFormDialog
      page={page ?? fields.length + (basis === 'note' ? 1 : basis ? basisFields.length : 0) > 10}
      title={title}
      wide={fields.length + (basis === 'note' ? 1 : basis ? basisFields.length : 0) > 6}
      pending={pending}
      submitDisabled={(fields.some((field) => field.name === 'departmentCode') && !departmentReady) || !successorReady}
      onClose={onClose}
      submitLabel={submitLabel}
      cancelLabel={cancelLabel}
      onSubmit={(event) => {
        event.preventDefault()
        const values = new FormData(event.currentTarget)
        if (value(values, 'successorEmployeeId') && values.get('noSuccessor')) {
          setValidation(true)
          return
        }
        setValidation(false)
        onSubmit(values)
      }}
    >
      <div className='grid content-start items-start gap-4 sm:grid-cols-2'>
        {[
          ...fields,
          ...(basis === 'note'
            ? [{ name: 'groundsNote', minLength: 1, maxLength: 500, initial: basisNote }]
            : basis
              ? basisFields
              : [])
        ]
          .filter(
            (field) =>
              (field.name !== 'contractEndDate' || (employmentType !== 'STAFF' && employmentType !== '')) &&
              !(field.name === 'lastWorkingDay' && checkedFields.blockAccessNow)
          )
          .map((field) =>
            field.name === 'departmentCode' ? (
              <EmployeeDepartmentSelect
                key={field.name}
                onReadyChange={setDepartmentReady}
                error={errors[field.name]}
              />
            ) : (
              <AdminField
                key={field.name}
                label={translate(`fields.${field.name}`, { defaultValue: translate('unknown') })}
                required={
                  !field.optional &&
                  !field.fixed &&
                  !(field.optionalWhenChecked && checkedFields[field.optionalWhenChecked])
                }
                description={
                  field.fixed ||
                  field.name === 'toDepartmentId' ||
                  (field.name === 'successorEmployeeId' && successorContext)
                    ? undefined
                    : (field.description ??
                      translate(`fieldHelp.${field.name}`, { defaultValue: translate('fieldHelp.default') }))
                }
                error={errors[field.name]}
              >
                {field.fixed ? (
                  <input
                    className={adminInputClass}
                    value={field.initialLabel ?? ''}
                    disabled
                    readOnly
                    required={!field.optional}
                  />
                ) : field.name === 'successorEmployeeId' && successorContext ? (
                  <SuccessorCandidatePicker
                    departmentId={successorContext.departmentId}
                    employeeId={successorContext.employeeId}
                    on={successorDate}
                    optional={successorContext.optional}
                  />
                ) : field.name === 'employeeId' || field.name === 'successorEmployeeId' ? (
                  <EmployeeLookup
                    name={field.name}
                    required={!field.optional}
                    initial={field.initial}
                    initialLabel={field.initialLabel}
                  />
                ) : field.name === 'toDepartmentId' || field.name === 'departmentId' ? (
                  <DepartmentLookup
                    name={field.name}
                    required={!field.optional}
                    initial={field.initial}
                    initialLabel={field.initialLabel}
                  />
                ) : field.name === 'eventId' && field.eventSource && field.employeeId ? (
                  <NoticeEventLookup source={field.eventSource} employeeId={field.employeeId} />
                ) : field.options ? (
                  <AdminSelect
                    name={field.name}
                    invalid={!!errors[field.name]}
                    required={!field.optional}
                    defaultValue={field.initial ?? ''}
                    options={field.options.map((option) => ({
                      value: option,
                      label: translate(`codes.${option}`, { defaultValue: translate('unknown') })
                    }))}
                    placeholder={translate('ui.pickOption', {
                      field: translate(`fields.${field.name}`, { defaultValue: translate('unknown') }).toLowerCase()
                    })}
                    onChange={field.name === 'employmentType' ? (next) => setEmploymentType(next) : undefined}
                  />
                ) : (
                  <input
                    name={field.name}
                    aria-invalid={!!errors[field.name] || undefined}
                    type={field.type === 'uuid' ? 'text' : (field.type ?? 'text')}
                    pattern={field.type === 'uuid' ? uuidPattern : field.pattern}
                    minLength={field.minLength}
                    maxLength={field.maxLength}
                    defaultValue={
                      field.type === 'checkbox' ? undefined : field.type === 'date' ? dates[field.name] : field.initial
                    }
                    defaultChecked={
                      field.type === 'checkbox'
                        ? field.initial === 'true' || field.initial === 'on' || Boolean(field.initial)
                        : undefined
                    }
                    placeholder={
                      field.type === 'checkbox' || field.type === 'date'
                        ? undefined
                        : translate(`placeholders.${field.name}`, {
                            defaultValue: translate('fieldPlaceholder', {
                              field: translate(`fields.${field.name}`, { defaultValue: translate('unknown') })
                            })
                          })
                    }
                    required={
                      !field.optional && !(field.optionalWhenChecked && checkedFields[field.optionalWhenChecked])
                    }
                    onChange={
                      field.type === 'checkbox'
                        ? (event) => setCheckedFields((current) => ({ ...current, [field.name]: event.target.checked }))
                        : field.type === 'date'
                          ? (event) => setDates((current) => ({ ...current, [field.name]: event.target.value }))
                          : undefined
                    }
                    className={field.type === 'checkbox' ? 'size-5 accent-primary' : adminInputClass}
                  />
                )}
              </AdminField>
            )
          )}
      </div>
      {basis === true && <p className='text-xs text-muted-foreground'>{translate('basisHelp')}</p>}
      {validation && (
        <p role='alert' className='text-sm text-danger'>
          {translate('successorConflict')}
        </p>
      )}
      {children}
    </AdminFormDialog>
  )
}
