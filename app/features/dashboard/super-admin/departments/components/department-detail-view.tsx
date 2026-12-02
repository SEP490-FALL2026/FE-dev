import { useCallback, useEffect, useRef, useState, type ChangeEvent, type MouseEvent } from 'react'
import { ArrowLeft, Building2, Trash2, Upload, UsersRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  getDepartmentGetQueryKey,
  getDepartmentListQueryKey,
  useDepartmentAvatarDelete,
  useDepartmentAvatarPut,
  useDepartmentGet
} from '~/shared/api/generated/operations/departments'
import { useDashboardFormat } from '../../../dashboard-ui'
import { AdminQueryState, AdminEmpty } from '../../shared/components/admin-query-state'
import { adminButtonClass } from '../../shared/components/admin-form'
import { useAdminMutationFeedback } from '../../shared/hooks/use-admin-mutation-feedback'
import { DepartmentStatus } from '../enums/department-status'
import { DepartmentForm } from './department-form'
import { DepartmentOverviewPanels } from './department-overview-panels'
import { DepartmentMembersPanel } from './department-members-panel'
import { DepartmentHeadHistory } from './department-head-history'
import { DepartmentActionForm, type DepartmentAction } from './department-action-form'
import { DepartmentAddEmployee } from './department-add-employee'
import { DepartmentHistoryPage } from './department-history-page'
import {
  DepartmentItSubstitutePanel,
  type EndingSubstituteTarget
} from './department-it-substitute-panel'

export function DepartmentDetailView({ id, onBack }: { id: string; onBack: () => void }) {
  const { t: translate } = useTranslation('adminOrganization')
  const { formatNumber } = useDashboardFormat()
  const [action, setAction] = useState<DepartmentAction | 'edit' | null>(null)
  const [addingEmployee, setAddingEmployee] = useState(false)
  const [appointSubstituteOpen, setAppointSubstituteOpen] = useState(false)
  const [endingSubstitute, setEndingSubstitute] = useState<EndingSubstituteTarget | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyOpening, setHistoryOpening] = useState(false)
  const historyOpenLock = useRef(false)
  const historyTrigger = useRef<HTMLButtonElement>(null)
  const openHistory = (event: MouseEvent<HTMLButtonElement>) => {
    if (historyOpenLock.current) return
    historyTrigger.current = event.currentTarget
    historyOpenLock.current = true
    setHistoryOpening(true)
    setHistoryOpen(true)
  }
  const historyReady = useCallback(() => setHistoryOpening(false), [])
  const closeHistory = useCallback(() => {
    setHistoryOpening(false)
    setHistoryOpen(false)
  }, [])
  useEffect(() => {
    if (!historyOpen && historyOpenLock.current) {
      historyOpenLock.current = false
      historyTrigger.current?.focus()
    }
  }, [historyOpen])
  const query = useDepartmentGet(id)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const avatarFeedback = useAdminMutationFeedback([getDepartmentGetQueryKey(id), getDepartmentListQueryKey()])
  const uploadAvatar = useDepartmentAvatarPut({ mutation: avatarFeedback })
  const deleteAvatar = useDepartmentAvatarDelete({ mutation: avatarFeedback })
  const avatarBusy = uploadAvatar.isPending || deleteAvatar.isPending
  const handleAvatarChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 1024 * 1024) {
      toast.error(translate('avatarTooLarge'))
      return
    }
    uploadAvatar.mutate({ id, data: { file } })
  }
  const department = query.data?.data
  const active = department?.status === DepartmentStatus.ACTIVE
  if (historyOpen && department && (department.headHistory.length > 6 || department.headHistoryHasMore))
    return <DepartmentHistoryPage department={department} onClose={closeHistory} />
  if (action === 'edit' && department) return <DepartmentForm department={department} onClose={() => setAction(null)} />
  if (addingEmployee && active && department)
    return (
      <DepartmentAddEmployee
        departmentId={id}
        departmentEffectiveFrom={department.effectiveFrom}
        onClose={() => setAddingEmployee(false)}
      />
    )
  return (
    <div className='grid gap-5'>
      <button type='button' className={`${adminButtonClass} justify-self-start`} onClick={onBack}>
        <ArrowLeft aria-hidden className='size-4' strokeWidth={1.5} />
        {translate('back')}
      </button>
      <AdminQueryState query={query}>
        {!department && <AdminEmpty />}
        {department && (
          <>
            <header className='page-banner z-20 flex min-w-0 flex-wrap items-center gap-5 !overflow-visible after:top-0 after:right-0'>
              <div className='flex w-full min-w-0 items-center gap-4 sm:w-auto sm:flex-1'>
                <span className='grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface text-primary shadow-sm ring-1 ring-primary/15'>
                  {department.avatarUrl ? (
                    <img
                      src={department.avatarUrl}
                      alt={translate('avatarAlt', { name: department.name })}
                      className='size-full object-cover'
                    />
                  ) : (
                    <Building2 aria-hidden className='size-7' strokeWidth={1.5} />
                  )}
                </span>
                <div className='min-w-0'>
                  <p className='truncate font-mono text-xs text-muted-foreground' title={department.code}>
                    {department.code}
                  </p>
                  <h1 className='mt-1 break-words text-2xl leading-tight font-semibold tracking-tight [overflow-wrap:anywhere] [text-wrap:balance]'>
                    {department.name}
                  </h1>
                  <div className='mt-2 flex flex-wrap items-center gap-2 text-xs font-medium'>
                    <span className='inline-flex items-center gap-2'>
                      <span
                        aria-hidden
                        className={`size-1.5 rounded-full ${active ? 'bg-success' : 'bg-muted-foreground'}`}
                      />
                      {Object.values(DepartmentStatus).includes(department.status)
                        ? translate(`departmentStatus.${department.status}`)
                        : translate('unknown')}
                    </span>
                    {department.starting && (
                      <span className='inline-flex items-center rounded-md bg-info/15 px-2 py-0.5 text-xs font-medium text-info-ink'>
                        {translate('startingBadge')}
                      </span>
                    )}
                  </div>
                  <div className='mt-2 flex flex-wrap items-center gap-2'>
                    <input
                      ref={avatarInputRef}
                      type='file'
                      accept='image/png,image/jpeg,image/webp'
                      className='sr-only'
                      aria-label={translate('avatarUpload')}
                      onChange={handleAvatarChange}
                    />
                    <button
                      type='button'
                      disabled={avatarBusy}
                      onClick={() => avatarInputRef.current?.click()}
                      className='inline-flex items-center gap-1 rounded-md border border-border/70 bg-surface px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle disabled:opacity-50'
                    >
                      <Upload aria-hidden className='size-3.5' strokeWidth={1.5} />
                      {translate('avatarUpload')}
                    </button>
                    {department.avatarUrl && (
                      <button
                        type='button'
                        disabled={avatarBusy}
                        onClick={() => deleteAvatar.mutate({ id })}
                        className='inline-flex items-center gap-1 rounded-md border border-border/70 bg-surface px-2.5 py-1 text-xs font-medium text-danger transition-colors hover:bg-danger/10 disabled:opacity-50'
                      >
                        <Trash2 aria-hidden className='size-3.5' strokeWidth={1.5} />
                        {translate('avatarRemove')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div className='ml-auto border-l border-border/80 pl-5 text-right'>
                <p className='font-mono text-3xl leading-none font-semibold tabular-nums'>
                  {formatNumber(department.memberCount)}
                </p>
                <p className='mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground'>
                  <UsersRound aria-hidden className='size-3.5' strokeWidth={1.5} />
                  {translate('members')}
                </p>
              </div>
              {active && (
                <details className='relative'>
                  <summary
                    className={`${adminButtonClass} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
                  >
                    {translate('actionsLabel')}
                  </summary>
                  <div className='absolute right-0 z-10 mt-2 grid min-w-60 gap-1 rounded-md border border-border bg-surface p-2 shadow-lg'>
                    <button className={adminButtonClass} type='button' onClick={() => setAction('edit')}>
                      {translate('editDepartment')}
                    </button>
                    {department.head && !department.successor && (
                      <button
                        className={adminButtonClass}
                        type='button'
                        onClick={() => setAction('designateSuccessor')}
                      >
                        {translate('actions.designateSuccessor')}
                      </button>
                    )}
                    {department.successor && (
                      <button className={adminButtonClass} type='button' onClick={() => setAction('clearSuccessor')}>
                        {translate('actions.clearSuccessor')}
                      </button>
                    )}
                    <button
                      className={`${adminButtonClass} text-danger`}
                      type='button'
                      onClick={() => setAction('deactivate')}
                    >
                      {translate('actions.deactivate')}
                    </button>
                  </div>
                </details>
              )}
            </header>
            <DepartmentOverviewPanels
              department={department}
              onViewHistory={openHistory}
              historyOpening={historyOpening}
              historyOpen={historyOpen}
              onAppointSubstitute={active && !department.itSubstitute ? () => setAppointSubstituteOpen(true) : undefined}
              onEndSubstitute={department.itSubstitute ? (target) => setEndingSubstitute(target) : undefined}
            />
            <DepartmentItSubstitutePanel
              department={department}
              active={active}
              appointOpen={appointSubstituteOpen}
              onOpenAppoint={() => setAppointSubstituteOpen(true)}
              onCloseAppoint={() => setAppointSubstituteOpen(false)}
              endingSubstitute={endingSubstitute}
              onRequestEnd={(target) => setEndingSubstitute(target)}
              onCloseEnd={() => setEndingSubstitute(null)}
            />
            <DepartmentMembersPanel
              key={id}
              id={id}
              onAddEmployee={active ? () => setAddingEmployee(true) : undefined}
            />
            {historyOpen && (
              <DepartmentHeadHistory department={department} onClose={closeHistory} onReady={historyReady} />
            )}
            {action && action !== 'edit' && (
              <DepartmentActionForm department={department} action={action} onClose={() => setAction(null)} />
            )}
          </>
        )}
      </AdminQueryState>
    </div>
  )
}
