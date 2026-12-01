import { useState } from 'react'
import { Briefcase, Plus, Trash2, UserPlus, UserX } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type {
  AppointUnplacedWorkDesignationBodyDtoWorksItem,
  AppointUnplacedWorkDesignationBodyDtoWorksItemWorkKind,
  UnplacedWorkDesignationListState,
  UnplacedWorkDesignationListWorkKind
} from '~/shared/api/generated/model'
import {
  getUnplacedWorkDesignationListQueryKey,
  useUnplacedWorkDesignationAppoint,
  useUnplacedWorkDesignationEnd,
  useUnplacedWorkDesignationList
} from '~/shared/api/generated/operations/departments'
import { useDeviceReturnTaskList } from '~/shared/api/generated/operations/device-return-tasks/device-return-task-list'
import { useEmployeeList } from '~/shared/api/generated/operations/employees/employee-list'
import { useItAdminList } from '~/shared/api/generated/operations/it-admins/it-admin-list'
import { useOffboardingCaseList } from '~/shared/api/generated/operations/offboarding-cases/offboarding-case-list'
import { useDebouncedValue } from '~/shared/lib/use-debounced-value'
import { WorkspaceEmptyState } from '~/shared/ui/workspace-empty-state'
import { useDashboardFormat } from '../../../dashboard-ui'
import {
  AdminField,
  AdminFormDialog,
  adminButtonClass,
  adminInputClass,
  adminPrimaryClass
} from '../../shared/components/admin-form'
import { AdminSectionTitle } from '../../shared/components/admin-page-header'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminSelect } from '../../shared/components/admin-select'
import { useAdminMutationFeedback } from '../../shared/hooks/use-admin-mutation-feedback'

const STATE_OPTIONS: UnplacedWorkDesignationListState[] = ['ACTIVE', 'ENDED', 'ALL']
const WORK_KINDS: UnplacedWorkDesignationListWorkKind[] = [
  'PROVISIONING_TASK',
  'OFFBOARDING_CASE',
  'DEVICE_RETURN_TASK',
  'DEVICE'
]

type SelectedWork = AppointUnplacedWorkDesignationBodyDtoWorksItem & { label: string }

export function UnplacedWorkDesignationsPanel() {
  const { t: translate } = useTranslation('admin')
  const { formatDate, formatDateTime } = useDashboardFormat()
  const [stateFilter, setStateFilter] = useState<UnplacedWorkDesignationListState>('ACTIVE')
  const [workKindFilter, setWorkKindFilter] = useState<UnplacedWorkDesignationListWorkKind | ''>('')
  const [employeeFilter, setEmployeeFilter] = useState<{ id: string; name: string } | null>(null)
  const [filterEmployeeSearch, setFilterEmployeeSearch] = useState('')
  const debouncedFilterEmployeeSearch = useDebouncedValue(filterEmployeeSearch, 300)
  const [page, setPage] = useState(1)

  const [appointOpen, setAppointOpen] = useState(false)
  const [endingTarget, setEndingTarget] = useState<{ id: string; employeeName: string } | null>(null)

  const filterEmployeesQuery = useEmployeeList({
    unplaced: 'true',
    page: 1,
    pageSize: 20,
    ...(debouncedFilterEmployeeSearch ? { q: debouncedFilterEmployeeSearch } : {})
  })

  const listQuery = useUnplacedWorkDesignationList({
    state: stateFilter,
    ...(workKindFilter ? { workKind: workKindFilter } : {}),
    ...(employeeFilter ? { employeeId: employeeFilter.id } : {}),
    page,
    pageSize: 20
  })

  const endFeedback = useAdminMutationFeedback([getUnplacedWorkDesignationListQueryKey()], () => setEndingTarget(null))
  const endMutation = useUnplacedWorkDesignationEnd({ mutation: { ...endFeedback, retry: false } })

  const items = listQuery.data?.data?.items ?? []

  return (
    <div className='space-y-6'>
      <section className='space-y-4 rounded-xl border border-border/80 bg-surface p-5 shadow-[0_1px_2px_rgb(0_0_0/4%),0_12px_28px_-24px_rgb(35_39_65/40%)] sm:p-6'>
        <div className='flex flex-wrap items-start justify-between gap-4'>
          <AdminSectionTitle title={translate('unplacedWork.title')} hint={translate('unplacedWork.hint')} />
          <button type='button' className={adminPrimaryClass} onClick={() => setAppointOpen(true)}>
            <UserPlus aria-hidden className='size-4' strokeWidth={1.5} />
            {translate('unplacedWork.appoint')}
          </button>
        </div>

        <div className='grid gap-3 md:grid-cols-3'>
          <AdminField label={translate('unplacedWork.stateFilter')}>
            <AdminSelect
              value={stateFilter}
              placeholder={translate('unplacedWork.stateFilter')}
              onChange={(next) => {
                setStateFilter((next || 'ACTIVE') as UnplacedWorkDesignationListState)
                setPage(1)
              }}
              options={STATE_OPTIONS.map((state) => ({
                value: state,
                label: translate(`unplacedWork.states.${state}`)
              }))}
            />
          </AdminField>
          <AdminField label={translate('unplacedWork.workKindFilter')}>
            <AdminSelect
              value={workKindFilter}
              placeholder={translate('unplacedWork.allWorkKinds')}
              onChange={(next) => {
                setWorkKindFilter(next as UnplacedWorkDesignationListWorkKind | '')
                setPage(1)
              }}
              options={[
                { value: '', label: translate('unplacedWork.allWorkKinds') },
                ...WORK_KINDS.map((kind) => ({
                  value: kind,
                  label: translate(`unplacedWork.workKinds.${kind}`)
                }))
              ]}
            />
          </AdminField>
          <AdminField label={translate('unplacedWork.employeeFilter')}>
            <AdminSelect
              value={employeeFilter?.id ?? ''}
              onChange={(next, option) => {
                setEmployeeFilter(next && option ? { id: option.value, name: option.label } : null)
                setPage(1)
              }}
              onSearchChange={setFilterEmployeeSearch}
              selectedLabel={employeeFilter?.name}
              loading={filterEmployeesQuery.isFetching}
              options={[
                { value: '', label: translate('unplacedWork.allEmployees') },
                ...(filterEmployeesQuery.data?.data?.items ?? []).map((emp) => ({
                  value: emp.id,
                  label: emp.fullName,
                  description: emp.employeeCode
                }))
              ]}
              placeholder={translate('unplacedWork.allEmployees')}
            />
          </AdminField>
        </div>

        <AdminQueryState query={listQuery}>
          {!items.length ? (
            <WorkspaceEmptyState
              icon={Briefcase}
              title={translate('unplacedWork.emptyTitle')}
              description={translate('unplacedWork.emptyHint')}
            />
          ) : (
            <ul className='divide-y divide-border/50'>
              {items.map((item) => {
                const isEnded = Boolean(item.endedAt)
                return (
                  <li key={item.id} className='flex flex-wrap items-start justify-between gap-3 py-4 first:pt-0 last:pb-0'>
                    <div className='min-w-0 space-y-1 text-sm'>
                      <div className='flex flex-wrap items-center gap-2'>
                        <p className='font-semibold'>{item.employee.fullName}</p>
                        <span className='rounded-md bg-surface-subtle px-2 py-0.5 text-xs font-medium text-foreground'>
                          {translate(`unplacedWork.workKinds.${item.workKind}`, {
                            defaultValue: translate('unknown')
                          })}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            isEnded ? 'bg-surface-subtle text-muted-foreground' : 'bg-success/15 text-success'
                          }`}
                        >
                          {translate(isEnded ? 'unplacedWork.states.ENDED' : 'unplacedWork.states.ACTIVE')}
                        </span>
                      </div>
                      <p className='text-muted-foreground'>
                        {translate('unplacedWork.designee')}: <span className='font-medium text-foreground'>{item.designee.fullName}</span>
                      </p>
                      <p className='whitespace-pre-wrap break-words text-muted-foreground'>{item.reason}</p>
                      <p className='text-xs text-muted-foreground'>
                        {translate('unplacedWork.appointedAt')}:{' '}
                        <span className='font-mono tabular-nums'>{formatDateTime(item.appointedAt)}</span>
                        {item.endedAt && (
                          <>
                            {' · '}
                            {translate('unplacedWork.endedAt')}:{' '}
                            <span className='font-mono tabular-nums'>{formatDateTime(item.endedAt)}</span>
                          </>
                        )}
                        {item.endCause && (
                          <>
                            {' · '}
                            {translate('unplacedWork.endCause')}:{' '}
                            {translate(`unplacedWork.endCauses.${item.endCause}`, {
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
                        onClick={() => setEndingTarget({ id: item.id, employeeName: item.employee.fullName })}
                      >
                        <UserX aria-hidden className='size-4' strokeWidth={1.5} />
                        {translate('unplacedWork.end')}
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
      </section>

      {appointOpen && (
        <AppointUnplacedWorkDialog
          formatDate={formatDate}
          onClose={() => setAppointOpen(false)}
        />
      )}

      {endingTarget && (
        <AdminFormDialog
          title={translate('unplacedWork.endTitle')}
          pending={endMutation.isPending}
          submitLabel={translate('unplacedWork.endSubmit')}
          onClose={() => setEndingTarget(null)}
          onSubmit={(event) => {
            event.preventDefault()
            if (endMutation.isPending) return
            endMutation.mutate({ id: endingTarget.id })
          }}
        >
          <p className='text-sm text-muted-foreground'>{translate('unplacedWork.endConfirm')}</p>
        </AdminFormDialog>
      )}
    </div>
  )
}

function AppointUnplacedWorkDialog({
  formatDate,
  onClose
}: {
  formatDate: (value: string) => string
  onClose: () => void
}) {
  const { t: translate } = useTranslation('admin')
  const [employee, setEmployee] = useState<{ id: string; name: string } | null>(null)
  const [employeeSearch, setEmployeeSearch] = useState('')
  const debouncedEmployeeSearch = useDebouncedValue(employeeSearch, 300)
  const [employeePage, setEmployeePage] = useState(1)
  const [designee, setDesignee] = useState<{ id: string; name: string } | null>(null)
  const [adminPage, setAdminPage] = useState(1)
  const [reason, setReason] = useState('')
  const [selectedWorks, setSelectedWorks] = useState<SelectedWork[]>([])
  const [manualKind, setManualKind] = useState<AppointUnplacedWorkDesignationBodyDtoWorksItemWorkKind>('PROVISIONING_TASK')
  const [manualWorkId, setManualWorkId] = useState('')

  const employeesQuery = useEmployeeList({
    unplaced: 'true',
    page: employeePage,
    pageSize: 20,
    ...(debouncedEmployeeSearch ? { q: debouncedEmployeeSearch } : {})
  })
  const adminsQuery = useItAdminList({ page: adminPage, pageSize: 20 })
  const offboardingsQuery = useOffboardingCaseList(
    { page: 1, pageSize: 50, state: 'HANDING_OVER' },
    { query: { enabled: Boolean(employee) } }
  )
  const deviceReturnTasksQuery = useDeviceReturnTaskList(
    { scope: 'ALL', state: 'OPEN', page: 1, pageSize: 50 },
    { query: { enabled: Boolean(employee) } }
  )

  const feedback = useAdminMutationFeedback([getUnplacedWorkDesignationListQueryKey()], onClose)
  const mutation = useUnplacedWorkDesignationAppoint({ mutation: { ...feedback, retry: false } })

  const matchingOffboardings = (offboardingsQuery.data?.data?.items ?? []).filter(
    (item) => employee && item.employee.id === employee.id
  )
  const matchingDeviceTasks = (deviceReturnTasksQuery.data?.data?.items ?? []).filter(
    (item) => employee && item.employee.id === employee.id
  )

  const toggleWork = (work: SelectedWork) => {
    setSelectedWorks((previous) => {
      const exists = previous.some((item) => item.workKind === work.workKind && item.workId === work.workId)
      if (exists) return previous.filter((item) => !(item.workKind === work.workKind && item.workId === work.workId))
      return [...previous, work]
    })
  }

  const addManualWork = () => {
    const trimmedId = manualWorkId.trim()
    if (!trimmedId) return
    const exists = selectedWorks.some((item) => item.workKind === manualKind && item.workId === trimmedId)
    if (!exists) {
      setSelectedWorks((previous) => [
        ...previous,
        {
          workKind: manualKind,
          workId: trimmedId,
          label: `${translate(`unplacedWork.workKinds.${manualKind}`)} · ${trimmedId}`
        }
      ])
    }
    setManualWorkId('')
  }

  const trimmedReason = reason.trim()
  const submitDisabled =
    !employee ||
    !designee ||
    !trimmedReason ||
    selectedWorks.length === 0 ||
    employeesQuery.isFetching ||
    adminsQuery.isFetching

  return (
    <AdminFormDialog
      title={translate('unplacedWork.appointTitle')}
      pending={mutation.isPending}
      submitLabel={translate('unplacedWork.appointSubmit')}
      submitDisabled={submitDisabled}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (submitDisabled || mutation.isPending) return
        mutation.mutate({
          data: {
            employeeId: employee.id,
            designeeEmployeeId: designee.id,
            reason: trimmedReason,
            works: selectedWorks.map(({ workKind, workId }) => ({ workKind, workId }))
          }
        })
      }}
    >
      <AdminQueryState query={employeesQuery}>
        <AdminField label={translate('unplacedWork.employee')} required>
          <AdminSelect
            required
            value={employee?.id ?? ''}
            onChange={(_, option) => {
              setEmployee(option ? { id: option.value, name: option.label } : null)
              setSelectedWorks([])
            }}
            onSearchChange={(text) => {
              setEmployeeSearch(text)
              setEmployeePage(1)
            }}
            selectedLabel={employee?.name}
            loading={employeesQuery.isFetching}
            options={(employeesQuery.data?.data?.items ?? []).map((item) => ({
              value: item.id,
              label: item.fullName,
              description: item.employeeCode
            }))}
            placeholder={translate('unplacedWork.employeePlaceholder')}
          />
        </AdminField>
        <AdminPagination
          pagination={employeesQuery.data?.data?.pagination}
          disabled={employeesQuery.isFetching}
          onPageChange={setEmployeePage}
        />
      </AdminQueryState>

      {employee && (
        <div className='space-y-3 rounded-lg border border-border/70 bg-surface-subtle/40 p-3'>
          <div>
            <p className='text-sm font-medium'>{translate('unplacedWork.works')}</p>
            <p className='text-xs text-muted-foreground'>{translate('unplacedWork.worksHelp')}</p>
          </div>

          {matchingOffboardings.length > 0 && (
            <div className='space-y-1.5'>
              <p className='text-xs font-medium text-muted-foreground'>{translate('unplacedWork.openOffboardingCases')}</p>
              {matchingOffboardings.map((item) => {
                const checked = selectedWorks.some(
                  (w) => w.workKind === 'OFFBOARDING_CASE' && w.workId === item.id
                )
                const label = `${item.employee.fullName} · ${formatDate(item.lastWorkingDay)}`
                return (
                  <label key={item.id} className='flex cursor-pointer items-center gap-2 text-sm'>
                    <input
                      type='checkbox'
                      checked={checked}
                      onChange={() =>
                        toggleWork({
                          workKind: 'OFFBOARDING_CASE',
                          workId: item.id,
                          label
                        })
                      }
                    />
                    <span>{label}</span>
                  </label>
                )
              })}
            </div>
          )}

          {matchingDeviceTasks.length > 0 && (
            <div className='space-y-1.5'>
              <p className='text-xs font-medium text-muted-foreground'>
                {translate('unplacedWork.openDeviceReturnTasks')}
              </p>
              {matchingDeviceTasks.map((item) => {
                const checked = selectedWorks.some(
                  (w) => w.workKind === 'DEVICE_RETURN_TASK' && w.workId === item.id
                )
                const label = `${item.device.assetCode} (${item.device.hostname}) · ${formatDate(item.dueOn)}`
                return (
                  <label key={item.id} className='flex cursor-pointer items-center gap-2 text-sm'>
                    <input
                      type='checkbox'
                      checked={checked}
                      onChange={() =>
                        toggleWork({
                          workKind: 'DEVICE_RETURN_TASK',
                          workId: item.id,
                          label
                        })
                      }
                    />
                    <span>{label}</span>
                    {item.waiting && (
                      <span className='rounded-full bg-warning/15 px-2 py-0.5 text-xs text-warning-ink'>
                        {translate('unplacedWork.waitingBadge')}
                      </span>
                    )}
                  </label>
                )
              })}
            </div>
          )}

          {!offboardingsQuery.isFetching &&
            !deviceReturnTasksQuery.isFetching &&
            matchingOffboardings.length === 0 &&
            matchingDeviceTasks.length === 0 && (
              <p className='text-xs text-muted-foreground'>{translate('unplacedWork.noMatchingWorks')}</p>
            )}

          <div className='space-y-2 border-t border-border/60 pt-2'>
            <p className='text-xs font-medium text-muted-foreground'>{translate('unplacedWork.manualWorkSection')}</p>
            <div className='grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end'>
              <AdminField label={translate('unplacedWork.workKindLabel')}>
                <AdminSelect
                  value={manualKind}
                  placeholder={translate('unplacedWork.workKindLabel')}
                  onChange={(next) =>
                    setManualKind(
                      (next || 'PROVISIONING_TASK') as AppointUnplacedWorkDesignationBodyDtoWorksItemWorkKind
                    )
                  }
                  options={WORK_KINDS.map((kind) => ({
                    value: kind,
                    label: translate(`unplacedWork.workKinds.${kind}`)
                  }))}
                />
              </AdminField>
              <AdminField label={translate('unplacedWork.workIdLabel')}>
                <input
                  type='text'
                  className={adminInputClass}
                  placeholder={translate('unplacedWork.workIdPlaceholder')}
                  value={manualWorkId}
                  onChange={(event) => setManualWorkId(event.target.value)}
                />
              </AdminField>
              <button
                type='button'
                className={adminButtonClass}
                disabled={!manualWorkId.trim()}
                onClick={addManualWork}
              >
                <Plus aria-hidden className='size-4' strokeWidth={1.5} />
                {translate('unplacedWork.addWork')}
              </button>
            </div>
          </div>

          {selectedWorks.length > 0 && (
            <div className='space-y-1.5 border-t border-border/60 pt-2'>
              <p className='text-xs font-medium text-muted-foreground'>
                {translate('unplacedWork.selectedWorks', { count: selectedWorks.length })}
              </p>
              <ul className='space-y-1'>
                {selectedWorks.map((work) => (
                  <li
                    key={`${work.workKind}:${work.workId}`}
                    className='flex items-center justify-between gap-2 rounded-md bg-surface px-2.5 py-1.5 text-xs'
                  >
                    <span className='truncate'>{work.label}</span>
                    <button
                      type='button'
                      className='inline-flex items-center gap-1 text-danger hover:underline'
                      onClick={() => toggleWork(work)}
                    >
                      <Trash2 aria-hidden className='size-3.5' strokeWidth={1.5} />
                      {translate('unplacedWork.removeWork')}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <AdminQueryState query={adminsQuery}>
        <AdminField label={translate('unplacedWork.designee')} required>
          <AdminSelect
            required
            value={designee?.id ?? ''}
            onChange={(_, option) => setDesignee(option ? { id: option.value, name: option.label } : null)}
            selectedLabel={designee?.name}
            loading={adminsQuery.isFetching}
            options={(adminsQuery.data?.data?.items ?? []).map((item) => ({
              value: item.employeeId,
              label: item.fullName
            }))}
            placeholder={translate('unplacedWork.designeePlaceholder')}
          />
        </AdminField>
        <AdminPagination
          pagination={adminsQuery.data?.data?.pagination}
          disabled={adminsQuery.isFetching}
          onPageChange={setAdminPage}
        />
      </AdminQueryState>

      <AdminField label={translate('unplacedWork.reason')} required>
        <textarea
          required
          minLength={1}
          maxLength={500}
          className={adminInputClass}
          placeholder={translate('unplacedWork.reasonPlaceholder')}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </AdminField>
    </AdminFormDialog>
  )
}
