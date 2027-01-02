import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDepartmentSuccessorCandidatesList } from '~/shared/api/generated/operations/departments/department-successor-candidates-list'
import { AdminQueryState } from './admin-query-state'
import { AdminSelect } from './admin-select'

export function SuccessorCandidatePicker({
  departmentId,
  employeeId,
  on,
  optional = false,
  name = 'successorEmployeeId'
}: {
  departmentId: string
  employeeId: string
  on: string
  optional?: boolean
  name?: string
}) {
  const { t } = useTranslation('adminPersonnel')
  const [selected, setSelected] = useState('')
  const enabled = Boolean(departmentId && employeeId && on)
  const query = useDepartmentSuccessorCandidatesList(
    departmentId,
    { leavingEmployeeId: employeeId, on },
    { query: { enabled, retry: false } }
  )
  const candidates = query.data?.data?.candidates
  if (!enabled) return <p className='text-sm text-muted-foreground'>{t('successorCandidates.enterDate')}</p>
  return (
    <AdminQueryState query={query}>
      {!query.data?.data ? (
        <p role='alert' className='text-sm text-danger'>
          {t('successorCandidates.unavailable')}
        </p>
      ) : query.data.data.required ? (
        <>
          <AdminSelect
            name={name}
            required={!optional}
            clearable={optional}
            value={candidates?.some((candidate) => candidate.employeeId === selected) ? selected : ''}
            onChange={setSelected}
            options={query.data.data.candidates.map((candidate) => ({
              value: candidate.employeeId,
              label: candidate.fullName,
              description: candidate.employeeCode
            }))}
            placeholder={t('successorCandidates.choose')}
            emptyText={t('successorCandidates.empty')}
          />
          {candidates?.length === 0 && (
            <p className='text-sm text-muted-foreground'>{t('successorCandidates.empty')}</p>
          )}
        </>
      ) : (
        <p className='text-sm text-muted-foreground'>{t('successorCandidates.notRequired')}</p>
      )}
    </AdminQueryState>
  )
}
