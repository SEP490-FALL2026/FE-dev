import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { UpdateEmployeeBodyDto } from '~/shared/api/generated/model/employees'
import { useEmployeeCreate } from '~/shared/api/generated/operations/employees/employee-create'
import { useEmployeeUpdateOfficialFields } from '~/shared/api/generated/operations/employees/employee-update-official-fields'
import { getEmployeeListQueryKey } from '~/shared/api/generated/operations/employees/employee-list'
import { getEmployeeGetQueryKey, useEmployeeGet } from '~/shared/api/generated/operations/employees/employee-get'
import { getAccountCandidatesListQueryKey } from '~/shared/api/generated/operations/app-users/account-candidates-list'
import { adminButtonClass } from '../../shared/components/admin-form'
import { usePersonnelMutationFeedback } from '../../shared/hooks/use-personnel-mutation-feedback'
import { PersonnelForm, value, type PersonnelField } from '../../shared/components/personnel-form'
import { employmentTypes } from '../enums/employment-type'
import { employeeCorrectionPath, personnelPath } from '../../super-admin-nav'
import type { PersonnelFormRoute } from '../personnel-navigation'
import { EmployeeDirectory } from './employee-directory'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { readEmployeeContractDate } from '../employee-contract-date'
import { readEmployeeFieldErrors } from '../employee-field-errors'
import { useSelfPersonnel } from '../../shared/hooks/use-self-personnel'

export function EmployeePanel({
  form,
  renderAccountDetail
}: { form?: PersonnelFormRoute; renderAccountDetail?: (id: string, onClose: () => void) => ReactNode } = {}) {
  const { t: translate } = useTranslation('adminPersonnel')
  const navigate = useNavigate()
  const action = form?.action
  const employeeId = form?.action === 'update' ? form.employeeId : ''
  const mounted = useRef(true)
  const [noChanges, setNoChanges] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const employeeQuery = useEmployeeGet(employeeId, {
    query: { enabled: action === 'update' && !!employeeId, retry: false }
  })
  const employee = employeeQuery.data?.data?.id === employeeId ? employeeQuery.data.data : undefined
  const self = useSelfPersonnel(employeeId)
  const contractDate = readEmployeeContractDate(employee)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const closeForm = () => {
    if (mounted.current) void navigate(personnelPath(employeeId))
  }
  const feedback = usePersonnelMutationFeedback(
    [
      getEmployeeListQueryKey(),
      getAccountCandidatesListQueryKey(),
      ...(employeeId ? [getEmployeeGetQueryKey(employeeId)] : [])
    ],
    closeForm
  )
  const onError = async (error: unknown) => {
    setFieldErrors(
      Object.fromEntries(
        Object.entries(readEmployeeFieldErrors(error)).map(([field, code]) => [
          field,
          translate(`fieldErrors.${code}`, { defaultValue: translate('fieldErrors.INVALID') })
        ])
      )
    )
    await feedback.onError(error)
  }
  const create = useEmployeeCreate({ mutation: { ...feedback, onError, retry: false } })
  const update = useEmployeeUpdateOfficialFields({ mutation: { ...feedback, onError, retry: false } })
  const pending = create.isPending || update.isPending
  const fields: PersonnelField[] = [
    ...(action === 'create'
      ? [
          { name: 'employeeCode', minLength: 3, maxLength: 20, pattern: '[A-Za-z0-9]+(-[A-Za-z0-9]+)*' },
          {
            name: 'departmentCode',
            optional: true
          }
        ]
      : [
          {
            name: 'employeeId',
            fixed: true,
            initialLabel: employee ? `${employee.employeeCode} — ${employee.fullName}` : ''
          }
        ]),
    { name: 'fullName', maxLength: 200, initial: employee?.fullName },
    { name: 'workEmail', type: 'email', maxLength: 254, optional: true, initial: employee?.workEmail ?? '' },
    {
      name: 'employmentType',
      options: employmentTypes,
      initial: employee?.employmentType
    },
    { name: 'hireDate', type: 'date', initial: employee?.hireDate },
    { name: 'contractEndDate', type: 'date', optional: true, initial: contractDate ?? '' },
    { name: 'jobTitle', maxLength: 1000, optional: true, initial: employee?.jobTitle ?? '' }
  ]
  return (
    <section className='space-y-5'>
      {!action && (
        <EmployeeDirectory
          renderAccountDetail={renderAccountDetail}
          onCorrect={(id) => void navigate(employeeCorrectionPath(id))}
        />
      )}
      {action === 'update' && (employeeQuery.isError || !employee || self) && (
        <div className='space-y-3'>
          <button type='button' className={adminButtonClass} onClick={closeForm}>
            {translate('backToProfile')}
          </button>
          <AdminQueryState query={employeeQuery}>
            <p role='alert'>{translate(self ? 'directory.selfChangeHint' : 'directory.notFound')}</p>
          </AdminQueryState>
        </div>
      )}
      {action && !self && (action === 'create' || (employeeQuery.isSuccess && employee)) && (
        <PersonnelForm
          key={`${action}-${employeeId}`}
          page
          title={translate(action === 'create' ? 'createEmployee' : 'updateEmployee')}
          pending={pending}
          fields={fields}
          errors={fieldErrors}
          onClose={closeForm}
          onSubmit={(values) => {
            if (pending) return
            setFieldErrors({})
            const fullName = value(values, 'fullName')
            const employmentType = employmentTypes.find((type) => type === value(values, 'employmentType'))
            if (!employmentType) return
            const hireDate = value(values, 'hireDate')
            const workEmail = value(values, 'workEmail')
            const jobTitle = value(values, 'jobTitle')
            const contractEndDate = employmentType === 'STAFF' ? '' : value(values, 'contractEndDate')
            const common: UpdateEmployeeBodyDto =
              action === 'update' && employee
                ? {
                    ...(fullName !== employee.fullName ? { fullName } : {}),
                    ...(employmentType !== employee.employmentType ? { employmentType } : {}),
                    ...(hireDate !== employee.hireDate ? { hireDate } : {}),
                    ...(workEmail !== (employee.workEmail ?? '') ? { workEmail: workEmail || null } : {}),
                    ...(jobTitle !== (employee.jobTitle ?? '') ? { jobTitle: jobTitle || null } : {}),
                    ...(contractEndDate !== (contractDate ?? '') ||
                    (employmentType === 'STAFF' && employee.employmentType !== 'STAFF')
                      ? { contractEndDate: contractEndDate || null }
                      : {})
                  }
                : {
                    ...(workEmail ? { workEmail } : {}),
                    ...(jobTitle ? { jobTitle } : {}),
                    ...(contractEndDate ? { contractEndDate } : {})
                  }
            if (action === 'create')
              create.mutate({
                data: {
                  ...common,
                  employeeCode: value(values, 'employeeCode'),
                  ...(value(values, 'departmentCode') ? { departmentCode: value(values, 'departmentCode') } : {}),
                  fullName: value(values, 'fullName'),
                  employmentType,
                  hireDate: value(values, 'hireDate'),
                  ...(contractEndDate ? { contractEndDate } : {})
                }
              })
            else if (employeeId && employee) {
              if (!Object.keys(common).length) {
                setNoChanges(true)
                return
              }
              setNoChanges(false)
              update.mutate({ id: employeeId, data: common })
            }
          }}
        >
          {noChanges && (
            <p role='alert' className='text-sm text-danger'>
              {translate('noEmployeeChanges')}
            </p>
          )}
        </PersonnelForm>
      )}
    </section>
  )
}
