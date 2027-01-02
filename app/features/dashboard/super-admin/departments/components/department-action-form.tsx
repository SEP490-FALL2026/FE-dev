import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { DepartmentResponseDtoData } from '~/shared/api/generated/model'
import {
  getDepartmentListQueryKey,
  getDepartmentGetQueryKey,
  useDepartmentDeactivate,
  useDepartmentHeadAssign,
  useDepartmentHeadVacate,
  useDepartmentSuccessorDesignate,
  useDepartmentSuccessorClear
} from '~/shared/api/generated/operations/departments'
import { AdminField, AdminFormDialog, adminInputClass } from '../../shared/components/admin-form'
import { getAdminError } from '../../shared/hooks/admin-errors'
import { useAdminMutationFeedback } from '../../shared/hooks/use-admin-mutation-feedback'
import { EmployeePicker } from './employee-picker'
import { SuccessorCandidatePicker } from '../../shared/components/successor-candidate-picker'
import {
  getDepartmentSuccessorCandidatesListQueryKey,
  useDepartmentSuccessorCandidatesList
} from '~/shared/api/generated/operations/departments/department-successor-candidates-list'
import { organizationSummaryQueryKeys } from '../hooks/organization-query-keys'

function extractInUseDetails(error: unknown): Array<[string, string]> {
  const failure = getAdminError(error)
  if (failure.code !== 'DEPARTMENT.IN_USE' || !failure.details || typeof failure.details !== 'object') return []
  return Object.entries(failure.details)
    .filter(
      ([key, value]) => key !== 'issues' && value !== null && value !== undefined && value !== 0 && value !== false
    )
    .map(([key, value]) => [key, Array.isArray(value) ? String(value.length) : String(value)])
}

export type DepartmentAction = 'deactivate' | 'assignHead' | 'vacateHead' | 'designateSuccessor' | 'clearSuccessor'
export function DepartmentActionForm({
  department,
  action,
  onClose
}: {
  department: NonNullable<DepartmentResponseDtoData>
  action: DepartmentAction
  onClose: () => void
}) {
  const { t: translate } = useTranslation('adminOrganization')
  const [inUseDetails, setInUseDetails] = useState<Array<[string, string]>>([])
  const [effectiveFrom, setEffectiveFrom] = useState('')
  const successorCandidates = useDepartmentSuccessorCandidatesList(
    department.id,
    { leavingEmployeeId: department.head?.employeeId ?? '', on: effectiveFrom },
    { query: { enabled: action === 'designateSuccessor' && Boolean(department.head && effectiveFrom), retry: false } }
  )
  const feedback = useAdminMutationFeedback(
    [
      ...organizationSummaryQueryKeys,
      getDepartmentListQueryKey(),
      getDepartmentGetQueryKey(department.id),
      getDepartmentSuccessorCandidatesListQueryKey(department.id)
    ],
    onClose
  )
  const options = {
    mutation: {
      ...feedback,
      retry: false,
      onError: async (error: unknown) => {
        setInUseDetails(extractInUseDetails(error))
        await feedback.onError(error)
      }
    }
  }
  const deactivate = useDepartmentDeactivate(options)
  const assign = useDepartmentHeadAssign(options)
  const vacate = useDepartmentHeadVacate(options)
  const designate = useDepartmentSuccessorDesignate(options)
  const clear = useDepartmentSuccessorClear(options)
  const pending = [deactivate, assign, vacate, designate, clear].some((mutation) => mutation.isPending)
  const person = action === 'assignHead' || action === 'designateSuccessor'
  const dated = person || action === 'vacateHead'
  const minimum = new Date()
  if (action === 'designateSuccessor') minimum.setDate(minimum.getDate() + 1)
  const minimumDate = [
    minimum.getFullYear(),
    String(minimum.getMonth() + 1).padStart(2, '0'),
    String(minimum.getDate()).padStart(2, '0')
  ].join('-')
  return (
    <AdminFormDialog
      danger={action === 'deactivate'}
      title={translate(`actions.${action}`)}
      onClose={onClose}
      pending={pending}
      submitDisabled={
        action === 'designateSuccessor' &&
        (!department.head ||
          !effectiveFrom ||
          !successorCandidates.isSuccess ||
          !successorCandidates.data?.data?.required ||
          !successorCandidates.data.data.candidates.length)
      }
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const common = { id: department.id, data: {} }
        const datedData = { ...common.data, effectiveFrom: String(form.get('effectiveFrom')) }
        const employeeData = { ...datedData, employeeId: String(form.get('employeeId') ?? '').trim() }
        if (person && !employeeData.employeeId) return
        if (action === 'deactivate') deactivate.mutate(common)
        else if (action === 'clearSuccessor') clear.mutate(common)
        else if (action === 'vacateHead') vacate.mutate({ id: department.id, data: datedData })
        else if (action === 'assignHead') assign.mutate({ id: department.id, data: employeeData })
        else designate.mutate({ id: department.id, data: employeeData })
      }}
    >
      <p className='text-sm text-muted-foreground'>{translate(`actionHelp.${action}`)}</p>
      {inUseDetails.length > 0 && (
        <div role='alert' className='space-y-2 rounded-md border border-danger/30 bg-danger/5 p-3 text-sm text-danger'>
          <p className='font-medium'>{translate('inUseSummary')}</p>
          <ul className='list-disc space-y-1 pl-5 font-mono text-xs'>
            {inUseDetails.map(([key, value]) => (
              <li key={key}>
                {key}: {value}
              </li>
            ))}
          </ul>
        </div>
      )}
      {action === 'assignHead' && <EmployeePicker name='employeeId' />}
      {action === 'designateSuccessor' && department.head && (
        <AdminField label={translate('editor.chooseHead')}>
          <SuccessorCandidatePicker
            departmentId={department.id}
            employeeId={department.head.employeeId}
            on={effectiveFrom}
            name='employeeId'
          />
        </AdminField>
      )}
      {dated && (
        <AdminField label={translate('effectiveFrom')}>
          <input
            className={adminInputClass}
            required
            name='effectiveFrom'
            type='date'
            min={minimumDate}
            value={effectiveFrom}
            onChange={(event) => setEffectiveFrom(event.target.value)}
          />
        </AdminField>
      )}
    </AdminFormDialog>
  )
}
