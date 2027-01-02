import { useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { DepartmentResponseDtoData } from '~/shared/api/generated/model/departments'
import {
  getDepartmentGetQueryKey,
  getDepartmentItSubstituteListQueryKey,
  getDepartmentListQueryKey,
  getDepartmentWarningListQueryKey,
  useDepartmentItSubstituteAppoint,
  useDepartmentItSubstituteEnd,
  useDepartmentItSubstituteList
} from '~/shared/api/generated/operations/departments'
import { useItAdminList } from '~/shared/api/generated/operations/it-admins/it-admin-list'
import { useDashboardFormat } from '../../../dashboard-ui'
import { AdminField, AdminFormDialog, adminButtonClass, adminInputClass } from '../../shared/components/admin-form'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { AdminEmpty, AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminSelect } from '../../shared/components/admin-select'
import { useAdminMutationFeedback } from '../../shared/hooks/use-admin-mutation-feedback'
import { organizationSummaryQueryKeys } from '../hooks/organization-query-keys'
import { DepartmentSection } from './department-section'

export function DepartmentItSubstitutePanel({ department }: { department: NonNullable<DepartmentResponseDtoData> }) {
  const { t } = useTranslation('adminOrganization')
  const { formatDateTime } = useDashboardFormat()
  const [page, setPage] = useState(1)
  const [appointOpen, setAppointOpen] = useState(false)
  const [adminPage, setAdminPage] = useState(1)
  const [person, setPerson] = useState<{ id: string; name: string }>()
  const [reason, setReason] = useState('')
  const [ending, setEnding] = useState<{ id: string; name: string }>()
  const history = useDepartmentItSubstituteList({ departmentId: department.id, state: 'ALL', page, pageSize: 20 })
  const candidates = useItAdminList({ page: adminPage, pageSize: 20 }, { query: { enabled: appointOpen } })
  const queries = [
    getDepartmentGetQueryKey(department.id),
    getDepartmentListQueryKey(),
    getDepartmentItSubstituteListQueryKey(),
    getDepartmentWarningListQueryKey(),
    ...organizationSummaryQueryKeys
  ]
  const closeAppoint = () => {
    setAppointOpen(false)
    setPerson(undefined)
    setReason('')
    setAdminPage(1)
  }
  const appointFeedback = useAdminMutationFeedback(queries, () => {
    closeAppoint()
    setPage(1)
  })
  const appoint = useDepartmentItSubstituteAppoint({ mutation: appointFeedback })
  const endFeedback = useAdminMutationFeedback(queries, () => setEnding(undefined))
  const end = useDepartmentItSubstituteEnd({ mutation: endFeedback })
  const canAppoint =
    department.status === 'ACTIVE' && !department.itSubstitute && history.isSuccess && !history.isFetching
  const canSave = canAppoint && Boolean(person && reason.trim()) && !candidates.isFetching && !candidates.isError
  const records = history.data?.data?.items ?? []

  return (
    <DepartmentSection title={t('itSubstitutes.title')} icon={ShieldAlert}>
      {canAppoint && (
        <button type='button' className={adminButtonClass} onClick={() => setAppointOpen(true)}>
          {t('itSubstitutes.appoint')}
        </button>
      )}
      <AdminQueryState query={history}>
        {!records.length && <AdminEmpty />}
        <ul className='mt-3 divide-y divide-border'>
          {records.map((record) => (
            <li key={record.id} className='grid gap-3 py-3 sm:grid-cols-[1fr_auto]'>
              <div className='min-w-0 space-y-1 text-sm'>
                <p className='truncate font-medium' title={record.substitute.fullName}>
                  {record.substitute.fullName}
                </p>
                <p className='break-words text-muted-foreground'>{record.reason}</p>
                <p className='text-muted-foreground'>
                  {t('itSubstitutes.appointedAt')} · <time>{formatDateTime(record.appointedAt)}</time>
                  {record.endedAt && (
                    <>
                      {' '}
                      · {t('itSubstitutes.endedAt')} · <time>{formatDateTime(record.endedAt)}</time>
                    </>
                  )}
                </p>
              </div>
              {record.endedAt === null && (
                <button
                  type='button'
                  className={adminButtonClass}
                  onClick={() => setEnding({ id: record.id, name: record.substitute.fullName })}
                >
                  {t('itSubstitutes.end')}
                </button>
              )}
            </li>
          ))}
        </ul>
        <AdminPagination
          pagination={history.data?.data?.pagination}
          disabled={history.isFetching}
          onPageChange={setPage}
        />
      </AdminQueryState>
      {appointOpen && (
        <AdminFormDialog
          title={t('itSubstitutes.appointTitle')}
          submitLabel={t('itSubstitutes.appointSubmit')}
          submitDisabled={!canSave}
          pending={appoint.isPending}
          onClose={closeAppoint}
          onSubmit={(event) => {
            event.preventDefault()
            if (!canSave || !person || appoint.isPending) return
            appoint.mutate(
              { id: department.id, data: { substituteEmployeeId: person.id, reason: reason.trim() } },
              {
                onSuccess: ({ data }) => {
                  if (data?.itAdminLoad.overLimit)
                    toast.warning(
                      t('editor.itAdminOverLimit', {
                        inCharge: data.itAdminLoad.inChargeCount,
                        substitute: data.itAdminLoad.substituteCount
                      })
                    )
                }
              }
            )
          }}
        >
          <AdminQueryState query={candidates}>
            <AdminField label={t('itSubstitutes.substituteLabel')} required>
              <AdminSelect
                required
                value={person?.id ?? ''}
                selectedLabel={person?.name}
                onChange={(id, option) => setPerson(option ? { id, name: option.label } : undefined)}
                placeholder={t('itSubstitutes.substitutePlaceholder')}
                options={(candidates.data?.data?.items ?? [])
                  .filter((item) => item.employeeId !== department.itAdmin?.employeeId)
                  .map((item) => ({ value: item.employeeId, label: item.fullName, description: item.employeeCode }))}
              />
            </AdminField>
            <AdminPagination
              pagination={candidates.data?.data?.pagination}
              disabled={candidates.isFetching}
              onPageChange={setAdminPage}
            />
          </AdminQueryState>
          <AdminField label={t('itSubstitutes.reasonLabel')}>
            <textarea
              className={adminInputClass}
              required
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </AdminField>
        </AdminFormDialog>
      )}
      {ending && (
        <AdminFormDialog
          title={t('itSubstitutes.endTitle')}
          submitLabel={t('itSubstitutes.endSubmit')}
          pending={end.isPending}
          onClose={() => setEnding(undefined)}
          onSubmit={(event) => {
            event.preventDefault()
            if (!end.isPending) end.mutate({ id: ending.id })
          }}
        >
          <p>{t('itSubstitutes.endConfirm', { name: ending.name })}</p>
        </AdminFormDialog>
      )}
    </DepartmentSection>
  )
}
