import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { ItHandoverResultResponseDtoData } from '~/shared/api/generated/model'
import { getSuperAdminDashboardGetQueryKey } from '~/shared/api/generated/operations/dashboards/super-admin-dashboard-get'
import { useOffboardingCaseItAdminHandover } from '~/shared/api/generated/operations/it-admin-handover/offboarding-case-it-admin-handover'
import {
  getOffboardingCaseGetQueryKey,
  useOffboardingCaseGet
} from '~/shared/api/generated/operations/offboarding-cases/offboarding-case-get'
import { getOffboardingCaseListQueryKey } from '~/shared/api/generated/operations/offboarding-cases/offboarding-case-list'
import { useOffboardingCaseRightList } from '~/shared/api/generated/operations/offboarding-cases/offboarding-case-right-list'
import {
  getOffboardingCaseChangeListQueryKey,
  useOffboardingCaseChangeList
} from '~/shared/api/generated/operations/offboarding-cases/offboarding-case-change-list'
import { useDashboardFormat } from '../../../dashboard-ui'
import { adminButtonClass } from '../../shared/components/admin-form'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { ItAdminHandoverDialog, ItAdminHandoverSummary } from '../../shared/components/it-admin-handover-dialog'
import { PersonnelCard, PersonnelList } from '../../shared/components/personnel-list'
import { getAdminError } from '../../shared/hooks/admin-errors'
import { recordAdminRetryDelay } from '../../shared/hooks/use-admin-retry-delay'
import { useSelfPersonnel } from '../../shared/hooks/use-self-personnel'

export function OffboardingDetail({
  id,
  onClose,
  onAction
}: {
  id: string
  onClose: () => void
  onAction: (kind: 'change' | 'left' | 'cancel') => void
}) {
  const { t: translate } = useTranslation('adminPersonnel')
  const { t: translateAdmin } = useTranslation('admin')
  const { formatDate, formatDateTime } = useDashboardFormat()
  const queryClient = useQueryClient()
  const [rightsPage, setRightsPage] = useState(1)
  const [changesPage, setChangesPage] = useState(1)
  const [handoverOpen, setHandoverOpen] = useState(false)
  const [handoverResult, setHandoverResult] = useState<ItHandoverResultResponseDtoData>(null)
  const query = useOffboardingCaseGet(id, { query: { retry: false } })
  const rights = useOffboardingCaseRightList(id, { page: rightsPage, pageSize: 20 })
  const changes = useOffboardingCaseChangeList(id, { page: changesPage, pageSize: 20 })
  const handoverMutation = useOffboardingCaseItAdminHandover({
    mutation: {
      retry: false,
      onSuccess: async (response) => {
        const result = response.data ?? null
        setHandoverResult(result)
        setHandoverOpen(false)
        await Promise.all(
          [
            getOffboardingCaseGetQueryKey(id),
            getOffboardingCaseListQueryKey(),
            getOffboardingCaseChangeListQueryKey(id),
            getSuperAdminDashboardGetQueryKey()
          ].map((queryKey) => queryClient.invalidateQueries({ queryKey }))
        )
        if (result) {
          toast.success(
            translate('itAdminHandover.resultSummary', {
              subscriptions: result.subscriptions,
              applications: result.applications,
              workspaces: result.workspaces,
              licenseLots: result.licenseLots
            })
          )
        } else {
          toast.success(translateAdmin('saved'))
        }
      },
      onError: (error) => {
        recordAdminRetryDelay(queryClient, error)
        const failure = getAdminError(error)
        toast.error(translateAdmin(`errors.${failure.key}`))
      }
    }
  })
  const data = query.data?.data
  const self = useSelfPersonnel(data?.employee.id ?? '')
  const code = (value: string) =>
    translate(`eventCodes.${value}`, {
      defaultValue: translate(`codes.${value}`, { defaultValue: translate('unknown') })
    })
  const canHandover =
    !self &&
    Boolean(data && !data.closed && data.itHandover?.state === 'PENDING') &&
    !query.isFetching &&
    !query.isError
  const canManageCase =
    !self && Boolean(data && data.state === 'HANDING_OVER' && !data.closed) && !query.isFetching && !query.isError
  return (
    <section className='space-y-5'>
      <header className='flex flex-wrap items-center justify-between gap-3'>
        <h2 className='text-xl font-semibold'>{translate('details.offboarding')}</h2>
        <button type='button' className={adminButtonClass} onClick={onClose}>
          {translate('details.backOffboarding')}
        </button>
      </header>
      <AdminQueryState query={query}>
        {!data ? (
          <p>{translate('directory.notFound')}</p>
        ) : (
          <>
            <PersonnelCard
              title={data.employee.fullName}
              actions={
                canManageCase || canHandover ? (
                  <>
                    {canHandover && (
                      <button type='button' className={adminButtonClass} onClick={() => setHandoverOpen(true)}>
                        {translate('itAdminHandover.action')}
                      </button>
                    )}
                    {canManageCase && (
                      <>
                        <button
                          type='button'
                          className={adminButtonClass}
                          disabled={data.pastLastDay}
                          onClick={() => onAction('change')}
                        >
                          {translate('changeLastDay')}
                        </button>
                        {data.pastLastDay && (
                          <button
                            type='button'
                            className={adminButtonClass}
                            title={translate('markLeftAutomaticHint')}
                            onClick={() => onAction('left')}
                          >
                            {translate('markLeft')}
                          </button>
                        )}
                        <button type='button' className={adminButtonClass} onClick={() => onAction('cancel')}>
                          {translate('cancelEvent')}
                        </button>
                      </>
                    )}
                  </>
                ) : undefined
              }
            >
              <p>
                {code(data.state)} · {translate(data.closed ? 'details.closed' : 'details.open')}
              </p>
              <p>{data.department?.name ?? translate('directory.unplaced')}</p>
              {data.roleFlags.EMERGENCY_ACCOUNT_HOLDER && <p>{translate('roleFlags.EMERGENCY_ACCOUNT_HOLDER')}</p>}
              {canManageCase && data.pastLastDay && (
                <p className='text-sm text-muted-foreground'>{translate('markLeftAutomaticHint')}</p>
              )}
              {self && <p className='text-sm text-muted-foreground'>{translate('directory.selfChangeHint')}</p>}
              <dl className='grid gap-4 sm:grid-cols-2'>
                <div>
                  <dt>{translate('fields.lastWorkingDay')}</dt>
                  <dd className='font-mono tabular-nums'>{formatDate(data.lastWorkingDay)}</dd>
                </div>
                <div>
                  <dt>{translate('details.departureEffective')}</dt>
                  <dd className='font-mono tabular-nums'>{formatDate(data.departureEffectiveOn)}</dd>
                </div>
                {data.handoverDueOn && (
                  <div>
                    <dt>{translate('details.handoverDue')}</dt>
                    <dd className='font-mono tabular-nums'>{formatDate(data.handoverDueOn)}</dd>
                  </div>
                )}
                <div>
                  <dt>{translate('details.access')}</dt>
                  <dd>
                    {translate(data.accessBlocked ? 'details.blocked' : 'details.unblocked')}
                    {data.accessBlockedFrom && <> · {formatDate(data.accessBlockedFrom)}</>}
                  </dd>
                </div>
                <div>
                  <dt>{translate('fields.groundsNote')}</dt>
                  <dd className='whitespace-pre-wrap break-words'>{data.groundsNote ?? translate('directory.none')}</dd>
                </div>
                <div>
                  <dt>{translate('details.recordedAt')}</dt>
                  <dd className='font-mono tabular-nums'>{formatDateTime(data.recordedAt)}</dd>
                </div>
              </dl>
              {data.accountLockMissing && <p className='text-warning'>{translate('details.accountLockMissing')}</p>}
              {data.headSuccessor?.employee && (
                <p>
                  {translate('fields.successorEmployeeId')}: {data.headSuccessor.employee.fullName}
                </p>
              )}
              {Object.entries(data.blockers)
                .filter(([, count]) => count > 0)
                .map(([kind, count]) => (
                  <p key={kind} className='text-warning'>
                    {translate(`departureIssues.${kind}`, {
                      count,
                      defaultValue: translate('details.otherBlocker', { count })
                    })}
                  </p>
                ))}
              {Object.entries(data.warnings.registered ?? {})
                .filter(([, count]) => count > 0)
                .map(([kind, count]) => (
                  <p key={kind} className='text-warning'>
                    {translate(`departureIssues.${kind}`, {
                      count,
                      defaultValue: translate('details.otherWarning', { count })
                    })}
                  </p>
                ))}
              {Object.entries(data.warnings.workspaces ?? {}).map(([id, workspace]) => (
                <p key={id} className='text-warning'>
                  {translate('details.workspaceWarning', { workspace })}
                </p>
              ))}
              {data.warnings.departmentWithoutHeadFrom && (
                <p className='text-warning'>
                  {translate('details.noHeadFrom', { date: formatDate(data.warnings.departmentWithoutHeadFrom) })}
                </p>
              )}
              {data.cancellation && <p>{translate('details.cancelledReason', { reason: data.cancellation.reason })}</p>}
              <ItAdminHandoverSummary itHandover={data.itHandover} result={handoverResult} stateLabel={code} />
              {data.checklist && (
                <dl className='grid gap-3 border-t border-border pt-4 sm:grid-cols-2'>
                  {Object.entries(data.checklist).map(([key, item]) => (
                    <div key={key}>
                      <dt>{translate(`details.checklist.${key}`, { defaultValue: translate('unknown') })}</dt>
                      <dd>{code(item.state)}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </PersonnelCard>
            {handoverOpen && canHandover && (
              <ItAdminHandoverDialog
                title={translate('itAdminHandover.titleOffboarding')}
                description={translate('itAdminHandover.helpOffboarding')}
                excludeEmployeeId={data.employee.id}
                pending={handoverMutation.isPending}
                onClose={() => setHandoverOpen(false)}
                onSubmit={(toItAdminEmployeeId) => handoverMutation.mutate({ id, data: { toItAdminEmployeeId } })}
              />
            )}
          </>
        )}
      </AdminQueryState>
      <section className='space-y-3' aria-label={translate('details.rights')}>
        <h3 className='font-semibold'>{translate('details.rights')}</h3>
        <AdminQueryState query={rights}>
          <PersonnelList empty={!rights.data?.data?.items.length}>
            {rights.data?.data?.items.map((right) => (
              <PersonnelCard key={right.assignmentId} title={right.application.name}>
                <p>{right.plan.name}</p>
                <p>{translate(right.revocable ? 'details.revocable' : 'impact.notRevocable')}</p>
                <p>
                  {formatDate(right.effectiveFrom)}
                  {right.validUntil && <> → {formatDate(right.validUntil)}</>}
                </p>
                {right.revocation && (
                  <p>
                    {translate('details.revocation')}: {code(right.revocation.status)}
                  </p>
                )}
                {right.handover && (
                  <p>
                    {translate('details.handover')}: {code(right.handover.status)} · {formatDate(right.handover.dueOn)}
                  </p>
                )}
                {right.accessRunsOnUntil && (
                  <p>{translate('details.accessUntil', { date: formatDate(right.accessRunsOnUntil) })}</p>
                )}
                {right.revocationNote && <p className='whitespace-pre-wrap break-words'>{right.revocationNote}</p>}
              </PersonnelCard>
            ))}
          </PersonnelList>
          <AdminPagination
            pagination={rights.data?.data?.pagination}
            onPageChange={setRightsPage}
            disabled={rights.isFetching}
          />
        </AdminQueryState>
      </section>
      <section className='space-y-3' aria-label={translate('details.changes')}>
        <h3 className='font-semibold'>{translate('details.changes')}</h3>
        <AdminQueryState query={changes}>
          <PersonnelList empty={!changes.data?.data?.items.length}>
            {changes.data?.data?.items.map((change) => (
              <PersonnelCard key={change.id} title={code(change.kind)}>
                <p className='font-mono tabular-nums'>{formatDateTime(change.changedAt)}</p>
                {(change.oldLastWorkingDay || change.newLastWorkingDay) && (
                  <p>
                    {change.oldLastWorkingDay && formatDate(change.oldLastWorkingDay)} →{' '}
                    {change.newLastWorkingDay && formatDate(change.newLastWorkingDay)}
                  </p>
                )}
                {change.reason && <p className='whitespace-pre-wrap break-words'>{change.reason}</p>}
                <p>
                  {translate(
                    change.changedBySystem
                      ? 'details.bySystem'
                      : change.changedByProcedure
                        ? 'details.byProcedure'
                        : 'details.byAdmin'
                  )}
                </p>
              </PersonnelCard>
            ))}
          </PersonnelList>
          <AdminPagination
            pagination={changes.data?.data?.pagination}
            onPageChange={setChangesPage}
            disabled={changes.isFetching}
          />
        </AdminQueryState>
      </section>
    </section>
  )
}
