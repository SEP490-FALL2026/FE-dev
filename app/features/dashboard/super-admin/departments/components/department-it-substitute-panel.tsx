import { useState } from 'react'
import { ShieldAlert, UserPlus, UserX } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { DepartmentItSubstituteListState, DepartmentResponseDtoData } from '~/shared/api/generated/model'
import {
  getDepartmentGetQueryKey,
  getDepartmentItSubstituteListQueryKey,
  getDepartmentListQueryKey,
  useDepartmentItSubstituteAppoint,
  useDepartmentItSubstituteEnd,
  useDepartmentItSubstituteList
} from '~/shared/api/generated/operations/departments'
import { useItAdminList } from '~/shared/api/generated/operations/it-admins/it-admin-list'
import { WorkspaceEmptyState } from '~/shared/ui/workspace-empty-state'
import { useDashboardFormat } from '../../../dashboard-ui'
import {
  AdminField,
  AdminFormDialog,
  adminButtonClass,
  adminInputClass,
  adminPrimaryClass
} from '../../shared/components/admin-form'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminSelect } from '../../shared/components/admin-select'
import { getAdminError } from '../../shared/hooks/admin-errors'
import { recordAdminRetryDelay } from '../../shared/hooks/use-admin-retry-delay'
import { organizationSummaryQueryKeys } from '../hooks/organization-query-keys'
import { DepartmentSection } from './department-section'

const STATE_OPTIONS: DepartmentItSubstituteListState[] = ['ALL', 'ACTIVE', 'ENDED']

export interface EndingSubstituteTarget {
  id: string
  name: string
}

export function DepartmentItSubstitutePanel({
  department,
  active,
  appointOpen,
  onOpenAppoint,
  onCloseAppoint,
  endingSubstitute,
  onRequestEnd,
  onCloseEnd
}: {
  department: NonNullable<DepartmentResponseDtoData>
  active: boolean
  appointOpen: boolean
  onOpenAppoint: () => void
  onCloseAppoint: () => void
  endingSubstitute: EndingSubstituteTarget | null
  onRequestEnd: (target: EndingSubstituteTarget) => void
  onCloseEnd: () => void
}) {
  const { t: translate } = useTranslation('adminOrganization')
  const { t: translateAdmin } = useTranslation('admin')
  const { formatDateTime } = useDashboardFormat()
  const queryClient = useQueryClient()
  const [stateFilter, setStateFilter] = useState<DepartmentItSubstituteListState>('ALL')
  const [page, setPage] = useState(1)
  const [adminPage, setAdminPage] = useState(1)
  const [selectedAdmin, setSelectedAdmin] = useState<{ id: string; name: string } | null>(null)
  const [reason, setReason] = useState('')

  const listQuery = useDepartmentItSubstituteList({
    departmentId: department.id,
    state: stateFilter,
    page,
    pageSize: 20
  })

  const adminsQuery = useItAdminList(
    { page: adminPage, pageSize: 20 },
    { query: { enabled: appointOpen } }
  )

  const invalidateAll = async () => {
    await Promise.all(
      [
        getDepartmentGetQueryKey(department.id),
        getDepartmentListQueryKey(),
        getDepartmentItSubstituteListQueryKey(),
        ...organizationSummaryQueryKeys
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey }))
    )
  }

  const appointMutation = useDepartmentItSubstituteAppoint({
    mutation: {
      retry: false,
      onSuccess: async (response) => {
        await invalidateAll()
        const load = response.data?.itAdminLoad
        if (load?.overLimit) {
          toast.warning(
            translate('editor.itAdminOverLimit', {
              inCharge: load.inChargeCount,
              substitute: load.substituteCount
            }),
            { id: 'admin-department-it-substitute' }
          )
        } else {
          toast.success(translateAdmin('saved'), { id: 'admin-department-it-substitute' })
        }
        setSelectedAdmin(null)
        setReason('')
        onCloseAppoint()
      },
      onError: (error) => {
        recordAdminRetryDelay(queryClient, error)
        const failure = getAdminError(error)
        toast.error(translateAdmin(`errors.${failure.key}`), { id: 'admin-department-it-substitute' })
      }
    }
  })

  const endMutation = useDepartmentItSubstituteEnd({
    mutation: {
      retry: false,
      onSuccess: async () => {
        await invalidateAll()
        toast.success(translateAdmin('saved'), { id: 'admin-department-it-substitute' })
        onCloseEnd()
      },
      onError: (error) => {
        recordAdminRetryDelay(queryClient, error)
        const failure = getAdminError(error)
        toast.error(translateAdmin(`errors.${failure.key}`), { id: 'admin-department-it-substitute' })
      }
    }
  })

  const items = listQuery.data?.data?.items ?? []
  const trimmedReason = reason.trim()
  const canAppoint = active && !department.itSubstitute

  return (
    <DepartmentSection title={translate('itSubstitutes.title')} icon={ShieldAlert}>
      <div className='space-y-4'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <p className='text-sm text-muted-foreground'>{translate('itSubstitutes.hint')}</p>
          <div className='flex flex-wrap items-center gap-2'>
            <div
              role='group'
              aria-label={translate('itSubstitutes.stateFilter')}
              className='inline-flex rounded-lg border border-border/70 bg-surface-subtle/60 p-0.5'
            >
              {STATE_OPTIONS.map((option) => (
                <button
                  key={option}
                  type='button'
                  aria-pressed={stateFilter === option}
                  className={`min-h-8 rounded-md px-3 text-xs font-medium transition-colors ${
                    stateFilter === option
                      ? 'bg-primary-soft text-primary-ink'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                  onClick={() => {
                    setStateFilter(option)
                    setPage(1)
                  }}
                >
                  {translate(`itSubstitutes.states.${option}`)}
                </button>
              ))}
            </div>
            {canAppoint && (
              <button type='button' className={adminPrimaryClass} onClick={onOpenAppoint}>
                <UserPlus aria-hidden className='size-4' strokeWidth={1.5} />
                {translate('itSubstitutes.appoint')}
              </button>
            )}
          </div>
        </div>

        <AdminQueryState query={listQuery}>
          {!items.length ? (
            <WorkspaceEmptyState
              icon={ShieldAlert}
              title={translate('itSubstitutes.emptyTitle')}
              description={translate('itSubstitutes.emptyHint')}
            />
          ) : (
            <ul className='divide-y divide-border/60'>
              {items.map((item) => {
                const isEnded = Boolean(item.endedAt)
                return (
                  <li key={item.id} className='flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0'>
                    <div className='min-w-0 space-y-1 text-sm'>
                      <div className='flex flex-wrap items-center gap-2'>
                        <p className='font-semibold'>{item.substitute.fullName}</p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            isEnded ? 'bg-surface-subtle text-muted-foreground' : 'bg-success/15 text-success'
                          }`}
                        >
                          {translate(isEnded ? 'itSubstitutes.states.ENDED' : 'itSubstitutes.states.ACTIVE')}
                        </span>
                      </div>
                      {item.replaced && (
                        <p className='text-xs text-muted-foreground'>
                          {translate('itSubstitutes.replacedLabel')}: {item.replaced.fullName}
                        </p>
                      )}
                      <p className='whitespace-pre-wrap break-words text-muted-foreground'>{item.reason}</p>
                      <p className='text-xs text-muted-foreground'>
                        {translate('itSubstitutes.appointedAt')}:{' '}
                        <span className='font-mono tabular-nums'>{formatDateTime(item.appointedAt)}</span>
                        {item.endedAt && (
                          <>
                            {' · '}
                            {translate('itSubstitutes.endedAt')}:{' '}
                            <span className='font-mono tabular-nums'>{formatDateTime(item.endedAt)}</span>
                          </>
                        )}
                        {item.endCause && (
                          <>
                            {' · '}
                            {translate('itSubstitutes.endCause')}:{' '}
                            {translate(`itSubstitutes.endCauses.${item.endCause}`, {
                              defaultValue: translate('unknown')
                            })}
                          </>
                        )}
                      </p>
                    </div>
                    {!isEnded && (
                      <button
                        type='button'
                        className={`${adminButtonClass} text-danger`}
                        onClick={() => onRequestEnd({ id: item.id, name: item.substitute.fullName })}
                      >
                        <UserX aria-hidden className='size-4' strokeWidth={1.5} />
                        {translate('itSubstitutes.end')}
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          <AdminPagination
            pagination={listQuery.data?.data?.pagination}
            disabled={listQuery.isFetching}
            onPageChange={setPage}
          />
        </AdminQueryState>
      </div>

      {appointOpen && (
        <AdminFormDialog
          title={translate('itSubstitutes.appointTitle')}
          pending={appointMutation.isPending}
          submitLabel={translate('itSubstitutes.appointSubmit')}
          submitDisabled={!selectedAdmin || !trimmedReason || adminsQuery.isFetching || adminsQuery.isError}
          onClose={() => {
            setSelectedAdmin(null)
            setReason('')
            onCloseAppoint()
          }}
          onSubmit={(event) => {
            event.preventDefault()
            if (!selectedAdmin || !trimmedReason || appointMutation.isPending) return
            appointMutation.mutate({
              id: department.id,
              data: {
                substituteEmployeeId: selectedAdmin.id,
                reason: trimmedReason
              }
            })
          }}
        >
          <AdminQueryState query={adminsQuery}>
            <AdminField label={translate('itSubstitutes.substituteLabel')} required>
              <AdminSelect
                required
                value={selectedAdmin?.id ?? ''}
                onChange={(_, option) => setSelectedAdmin(option ? { id: option.value, name: option.label } : null)}
                selectedLabel={selectedAdmin?.name}
                loading={adminsQuery.isFetching}
                options={(adminsQuery.data?.data?.items ?? [])
                  .filter((admin) => admin.employeeId !== department.itAdmin?.employeeId)
                  .map((admin) => ({
                    value: admin.employeeId,
                    label: admin.fullName
                  }))}
                placeholder={translate('itSubstitutes.substitutePlaceholder')}
              />
            </AdminField>
            <AdminPagination
              pagination={adminsQuery.data?.data?.pagination}
              disabled={adminsQuery.isFetching}
              onPageChange={setAdminPage}
            />
          </AdminQueryState>
          <AdminField label={translate('itSubstitutes.reasonLabel')} required>
            <textarea
              required
              minLength={1}
              maxLength={500}
              className={adminInputClass}
              placeholder={translate('itSubstitutes.reasonPlaceholder')}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </AdminField>
        </AdminFormDialog>
      )}

      {endingSubstitute && (
        <AdminFormDialog
          title={translate('itSubstitutes.endTitle')}
          pending={endMutation.isPending}
          submitLabel={translate('itSubstitutes.endSubmit')}
          onClose={onCloseEnd}
          onSubmit={(event) => {
            event.preventDefault()
            if (endMutation.isPending) return
            endMutation.mutate({ id: endingSubstitute.id })
          }}
        >
          <p className='text-sm text-muted-foreground'>
            {translate('itSubstitutes.endConfirm', { name: endingSubstitute.name })}
          </p>
        </AdminFormDialog>
      )}
    </DepartmentSection>
  )
}
