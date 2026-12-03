import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Building2, KeyRound, Laptop, MessageSquareWarning } from 'lucide-react'
import { WorkspaceListFlag } from '~/shared/api/generated/model/workspaces'
import { useWorkspaceList } from '~/shared/api/generated/operations/workspaces/workspace-list'
import { useWorkspaceGet } from '~/shared/api/generated/operations/workspaces/workspace-get'
import { useLicenseLotList } from '~/shared/api/generated/operations/license-lots/license-lot-list'
import { useLicenseLotGet } from '~/shared/api/generated/operations/license-lots/license-lot-get'
import { useSubscriptionLineSeatChangeList } from '~/shared/api/generated/operations/subscription-lines/subscription-line-seat-change-list'
import { useDeviceReturnTaskList } from '~/shared/api/generated/operations/device-return-tasks/device-return-task-list'
import { useSaasIssueList } from '~/shared/api/generated/operations/saas-issues/saas-issue-list'
import { WorkspaceEmptyState } from '~/shared/ui/workspace-empty-state'
import { useDashboardFormat } from '../../../dashboard-ui'
import { AdminField, adminButtonClass, adminInputClass } from '../../shared/components/admin-form'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminSectionTitle } from '../../shared/components/admin-page-header'
import { AdminSelect } from '../../shared/components/admin-select'

const WORKSPACE_FLAGS = Object.values(WorkspaceListFlag)

function isWorkspaceFlag(value: string | null): value is WorkspaceListFlag {
  return value !== null && (WORKSPACE_FLAGS as readonly string[]).includes(value)
}

export function WorkspacesMonitoringPanel() {
  const { t: translate } = useTranslation('admin')
  const { formatNumber } = useDashboardFormat()
  const [searchParams, setSearchParams] = useSearchParams()
  const rawFlag = searchParams.get('flag')
  const flag = isWorkspaceFlag(rawFlag) ? rawFlag : ''
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const listQuery = useWorkspaceList({ page, pageSize: 20, ...(flag ? { flag } : {}) })
  const detailQuery = useWorkspaceGet(selectedId ?? '', { query: { enabled: Boolean(selectedId) } })

  if (selectedId) {
    const workspace = detailQuery.data?.data
    return (
      <section className='space-y-4 rounded-xl border border-border/80 bg-surface p-5 sm:p-6'>
        <button type='button' className={adminButtonClass} onClick={() => setSelectedId(null)}>
          {translate('oversight.readOnly.backToList')}
        </button>
        <AdminQueryState query={detailQuery}>
          {workspace && (
            <div className='space-y-4'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <div>
                  <h2 className='text-lg font-semibold'>{workspace.name}</h2>
                  <p className='text-sm text-muted-foreground'>{workspace.vendor.name}</p>
                </div>
                <span className='rounded-md bg-surface-subtle px-2.5 py-1 text-xs font-medium text-muted-foreground'>
                  {translate('oversight.readOnly.readOnlyBadge')}
                </span>
              </div>
              <dl className='grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4'>
                <div className='rounded-md bg-surface-subtle/60 p-3'>
                  <dt className='text-xs text-muted-foreground'>{translate('oversight.readOnly.workingAdmins')}</dt>
                  <dd className='mt-1 font-mono font-semibold tabular-nums'>
                    {formatNumber(workspace.workingAdminCount)} / {formatNumber(workspace.adminCount)}
                  </dd>
                </div>
                <div className='rounded-md bg-surface-subtle/60 p-3'>
                  <dt className='text-xs text-muted-foreground'>{translate('oversight.readOnly.subscriptions')}</dt>
                  <dd className='mt-1 font-mono font-semibold tabular-nums'>
                    {formatNumber(workspace.subscriptionCount)}
                  </dd>
                </div>
                <div className='rounded-md bg-surface-subtle/60 p-3'>
                  <dt className='text-xs text-muted-foreground'>
                    {translate('oversight.readOnly.responsibleItAdmin')}
                  </dt>
                  <dd className='mt-1 font-medium'>{workspace.responsibleItAdmin?.name ?? translate('none')}</dd>
                </div>
                <div className='rounded-md bg-surface-subtle/60 p-3'>
                  <dt className='text-xs text-muted-foreground'>{translate('oversight.readOnly.ownerEmail')}</dt>
                  <dd className='mt-1 break-all font-mono text-xs'>{workspace.ownerAccountEmail ?? translate('none')}</dd>
                </div>
              </dl>
              {workspace.flags.length > 0 && (
                <div className='flex flex-wrap gap-2'>
                  {workspace.flags.map((itemFlag) => (
                    <span
                      key={itemFlag}
                      className='inline-flex items-center gap-1 rounded-md bg-warning/15 px-2.5 py-1 text-xs font-medium text-warning-ink'
                    >
                      <AlertTriangle aria-hidden className='size-3.5' strokeWidth={1.5} />
                      {translate(`oversight.readOnly.flags.${itemFlag}`)}
                    </span>
                  ))}
                </div>
              )}
              <div className='space-y-2'>
                <h3 className='text-sm font-semibold'>{translate('oversight.readOnly.adminsList')}</h3>
                {workspace.admins.length === 0 ? (
                  <p className='text-sm text-muted-foreground'>{translate('none')}</p>
                ) : (
                  <ul className='divide-y divide-border/50 rounded-lg border border-border/70'>
                    {workspace.admins.map((admin) => {
                      const workspaceAdminRoles = translate('oversight.readOnly.workspaceAdminRoles', {
                        returnObjects: true
                      }) as Record<string, string>
                      return (
                        <li key={admin.employeeId} className='flex items-center justify-between gap-3 px-3 py-2 text-sm'>
                          <span className='font-medium'>{admin.name}</span>
                          <span className='text-xs text-muted-foreground'>
                            {workspaceAdminRoles[admin.role] ?? admin.role}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}
        </AdminQueryState>
      </section>
    )
  }

  const items = listQuery.data?.data?.items ?? []
  return (
    <section className='space-y-4 rounded-xl border border-border/80 bg-surface p-5 sm:p-6'>
      <div className='flex flex-wrap items-end justify-between gap-4'>
        <AdminSectionTitle
          title={translate('oversight.workspaces')}
          hint={translate('oversight.readOnly.readOnlyBadge')}
        />
        <div className='w-full sm:w-64'>
          <AdminField label={translate('oversight.readOnly.flagFilter')}>
            <AdminSelect
              value={flag}
              clearable
              placeholder={translate('oversight.readOnly.allFlags')}
              options={WORKSPACE_FLAGS.map((value) => ({
                value,
                label: translate(`oversight.readOnly.flags.${value}`)
              }))}
              onChange={(next) => {
                setPage(1)
                setSearchParams((previous) => {
                  const updated = new URLSearchParams(previous)
                  if (next) updated.set('flag', next)
                  else updated.delete('flag')
                  return updated
                })
              }}
            />
          </AdminField>
        </div>
      </div>
      <AdminQueryState query={listQuery}>
        {items.length === 0 ? (
          <WorkspaceEmptyState icon={Building2} title={translate('oversight.readOnly.noWorkspaces')} />
        ) : (
          <ul className='divide-y divide-border/50'>
            {items.map((workspace) => (
              <li
                key={workspace.id}
                className='grid gap-3 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center'
              >
                <div className='min-w-0 space-y-1.5'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <p className='font-medium'>{workspace.name}</p>
                    <span className='text-xs text-muted-foreground'>{workspace.vendor.name}</span>
                  </div>
                  <p className='text-xs text-muted-foreground'>
                    {translate('oversight.readOnly.workingAdmins')}:{' '}
                    <span className='font-mono font-medium tabular-nums'>
                      {formatNumber(workspace.workingAdminCount)}/{formatNumber(workspace.adminCount)}
                    </span>
                    {' · '}
                    {translate('oversight.readOnly.responsibleItAdmin')}:{' '}
                    {workspace.responsibleItAdmin?.name ?? translate('none')}
                  </p>
                  {workspace.flags.length > 0 && (
                    <div className='flex flex-wrap gap-1.5'>
                      {workspace.flags.map((itemFlag) => (
                        <span
                          key={itemFlag}
                          className='inline-flex items-center gap-1 rounded-md bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning-ink'
                        >
                          {translate(`oversight.readOnly.flags.${itemFlag}`)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type='button'
                  className={adminButtonClass}
                  onClick={() => setSelectedId(workspace.id)}
                >
                  {translate('details')}
                </button>
              </li>
            ))}
          </ul>
        )}
        <AdminPagination
          pagination={listQuery.data?.data?.pagination}
          disabled={listQuery.isFetching}
          onPageChange={setPage}
        />
      </AdminQueryState>
    </section>
  )
}

export function LicenseLotsMonitoringPanel() {
  const { t: translate } = useTranslation('admin')
  const { formatNumber, formatDate } = useDashboardFormat()
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [lineInput, setLineInput] = useState('')
  const [activeLineId, setActiveLineId] = useState('')
  const [ledgerPage, setLedgerPage] = useState(1)

  const lotsQuery = useLicenseLotList({ page, pageSize: 20 })
  const detailQuery = useLicenseLotGet(selectedId ?? '', { query: { enabled: Boolean(selectedId) } })
  const ledgerQuery = useSubscriptionLineSeatChangeList(
    activeLineId,
    { page: ledgerPage, pageSize: 20 },
    { query: { enabled: Boolean(activeLineId) } }
  )

  const lots = lotsQuery.data?.data?.items ?? []
  const changes = ledgerQuery.data?.data?.items ?? []

  return (
    <div className='space-y-6'>
      {selectedId ? (
        <section className='space-y-4 rounded-xl border border-border/80 bg-surface p-5 sm:p-6'>
          <button type='button' className={adminButtonClass} onClick={() => setSelectedId(null)}>
            {translate('oversight.readOnly.backToList')}
          </button>
          <AdminQueryState query={detailQuery}>
            {detailQuery.data?.data && (
              <div className='space-y-4'>
                <h2 className='text-lg font-semibold'>{detailQuery.data.data.plan.name}</h2>
                <dl className='grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4'>
                  <div className='rounded-md bg-surface-subtle/60 p-3'>
                    <dt className='text-xs text-muted-foreground'>{translate('oversight.readOnly.purchasedOn')}</dt>
                    <dd className='mt-1 font-mono tabular-nums'>{formatDate(detailQuery.data.data.purchasedOn)}</dd>
                  </div>
                  <div className='rounded-md bg-surface-subtle/60 p-3'>
                    <dt className='text-xs text-muted-foreground'>{translate('oversight.readOnly.licensesTotal')}</dt>
                    <dd className='mt-1 font-mono font-semibold tabular-nums'>
                      {formatNumber(detailQuery.data.data.licenseCount)}
                    </dd>
                  </div>
                  <div className='rounded-md bg-surface-subtle/60 p-3'>
                    <dt className='text-xs text-muted-foreground'>{translate('oversight.readOnly.assignedCount')}</dt>
                    <dd className='mt-1 font-mono font-semibold tabular-nums'>
                      {formatNumber(detailQuery.data.data.assigned)}
                    </dd>
                  </div>
                  <div className='rounded-md bg-surface-subtle/60 p-3'>
                    <dt className='text-xs text-muted-foreground'>{translate('oversight.readOnly.freeCount')}</dt>
                    <dd className='mt-1 font-mono font-semibold tabular-nums'>
                      {formatNumber(detailQuery.data.data.free)}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </AdminQueryState>
        </section>
      ) : (
        <section className='space-y-4 rounded-xl border border-border/80 bg-surface p-5 sm:p-6'>
          <AdminSectionTitle
            title={translate('oversight.licenseLots')}
            hint={translate('oversight.readOnly.readOnlyBadge')}
          />
          <AdminQueryState query={lotsQuery}>
            {lots.length === 0 ? (
              <WorkspaceEmptyState icon={KeyRound} title={translate('oversight.readOnly.noLicenseLots')} />
            ) : (
              <ul className='divide-y divide-border/50'>
                {lots.map((lot) => (
                  <li key={lot.id} className='grid gap-3 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center'>
                    <div className='min-w-0 space-y-1'>
                      <p className='font-medium'>{lot.plan.name}</p>
                      <p className='text-xs text-muted-foreground'>
                        {translate('oversight.readOnly.purchasedOn')}:{' '}
                        <span className='font-mono tabular-nums'>{formatDate(lot.purchasedOn)}</span>
                        {' · '}
                        {translate('oversight.readOnly.assignedCount')}:{' '}
                        <span className='font-mono tabular-nums'>
                          {formatNumber(lot.assigned)}/{formatNumber(lot.licenseCount)}
                        </span>
                        {' · '}
                        {translate('oversight.readOnly.keysInStore')}:{' '}
                        <span className='font-mono tabular-nums'>{formatNumber(lot.keysInStore)}</span>
                      </p>
                    </div>
                    <button type='button' className={adminButtonClass} onClick={() => setSelectedId(lot.id)}>
                      {translate('details')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <AdminPagination
              pagination={lotsQuery.data?.data?.pagination}
              disabled={lotsQuery.isFetching}
              onPageChange={setPage}
            />
          </AdminQueryState>
        </section>
      )}

      <section className='space-y-4 rounded-xl border border-border/80 bg-surface p-5 sm:p-6'>
        <AdminSectionTitle
          title={translate('oversight.readOnly.seatLedgerTitle')}
          hint={translate('oversight.readOnly.seatLedgerHint')}
        />
        <form
          className='flex flex-wrap items-end gap-3'
          onSubmit={(event) => {
            event.preventDefault()
            const trimmed = lineInput.trim()
            setLedgerPage(1)
            setActiveLineId(trimmed)
          }}
        >
          <div className='min-w-64 flex-1'>
            <AdminField label={translate('oversight.readOnly.subscriptionLineId')}>
              <input
                type='text'
                className={adminInputClass}
                value={lineInput}
                onChange={(event) => setLineInput(event.target.value)}
                placeholder={translate('oversight.readOnly.subscriptionLinePlaceholder')}
              />
            </AdminField>
          </div>
          <button type='submit' className={adminButtonClass} disabled={!lineInput.trim()}>
            {translate('oversight.readOnly.loadLedger')}
          </button>
        </form>
        {activeLineId && (
          <AdminQueryState query={ledgerQuery}>
            {changes.length === 0 ? (
              <p className='text-sm text-muted-foreground'>{translate('oversight.readOnly.noSeatChanges')}</p>
            ) : (
              <ul className='divide-y divide-border/50'>
                {changes.map((entry) => (
                  <li key={entry.id} className='flex flex-wrap items-center justify-between gap-3 py-3 text-sm'>
                    <div className='space-y-1'>
                      <p className='font-medium'>
                        <span className='font-mono tabular-nums'>{formatDate(entry.effectiveOn)}</span>
                        {' · '}
                        <span>{entry.reason}</span>
                      </p>
                      <p className='text-xs text-muted-foreground'>
                        {translate('oversight.readOnly.source')}:{' '}
                        {(
                          translate('oversight.readOnly.seatSources', { returnObjects: true }) as Record<string, string>
                        )[entry.source] ?? entry.source}
                        {entry.outOfProcess ? ` · ${translate('oversight.readOnly.outOfProcess')}` : ''}
                      </p>
                    </div>
                    <span className='font-mono font-semibold tabular-nums'>
                      {entry.delta > 0 ? `+${formatNumber(entry.delta)}` : formatNumber(entry.delta)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <AdminPagination
              pagination={ledgerQuery.data?.data?.pagination}
              disabled={ledgerQuery.isFetching}
              onPageChange={setLedgerPage}
            />
          </AdminQueryState>
        )}
      </section>
    </div>
  )
}

export function DeviceReturnsMonitoringPanel() {
  const { t: translate } = useTranslation('admin')
  const { formatDate } = useDashboardFormat()
  const [page, setPage] = useState(1)
  const query = useDeviceReturnTaskList({ scope: 'ALL', page, pageSize: 20 })
  const items = query.data?.data?.items ?? []

  return (
    <section className='space-y-4 rounded-xl border border-border/80 bg-surface p-5 sm:p-6'>
      <AdminSectionTitle
        title={translate('oversight.deviceReturns')}
        hint={translate('oversight.readOnly.readOnlyBadge')}
      />
      <AdminQueryState query={query}>
        {items.length === 0 ? (
          <WorkspaceEmptyState icon={Laptop} title={translate('oversight.readOnly.noDeviceReturns')} />
        ) : (
          <ul className='space-y-3'>
            {items.map((task) => (
              <li
                key={task.id}
                className={`rounded-lg border p-4 ${task.waiting ? 'border-warning/50 bg-warning/10' : 'border-border/70 bg-surface'}`}
              >
                <div className='flex flex-wrap items-start justify-between gap-3'>
                  <div className='space-y-1'>
                    <p className='font-medium'>
                      {task.device.assetCode} — {task.device.hostname}
                    </p>
                    <p className='text-sm text-muted-foreground'>
                      {task.employee.employeeCode} · {task.employee.fullName}
                      {task.department ? ` · ${task.department.name}` : ''}
                    </p>
                    <p className='text-xs text-muted-foreground'>
                      {translate('oversight.readOnly.dueOn')}:{' '}
                      <span className='font-mono tabular-nums'>{formatDate(task.dueOn)}</span>
                      {' · '}
                      {translate('oversight.readOnly.actingItAdmins')}:{' '}
                      {task.actingItAdmins.length > 0
                        ? task.actingItAdmins.map((admin) => admin.fullName).join(', ')
                        : translate('none')}
                    </p>
                  </div>
                  <div className='flex flex-wrap gap-1.5'>
                    {task.waiting && (
                      <span className='inline-flex items-center gap-1 rounded-md bg-warning/20 px-2.5 py-1 text-xs font-medium text-warning-ink'>
                        <AlertTriangle aria-hidden className='size-3.5' strokeWidth={1.5} />
                        {translate('oversight.readOnly.deviceWaiting')}
                      </span>
                    )}
                    {task.overdue && (
                      <span className='inline-flex items-center rounded-md bg-danger/15 px-2.5 py-1 text-xs font-medium text-danger'>
                        {translate('oversight.readOnly.deviceOverdue')}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <AdminPagination
          pagination={query.data?.data?.pagination}
          disabled={query.isFetching}
          onPageChange={setPage}
        />
      </AdminQueryState>
    </section>
  )
}

export function SaasIssuesMonitoringPanel() {
  const { t: translate } = useTranslation('admin')
  const { formatDate } = useDashboardFormat()
  const [page, setPage] = useState(1)
  const query = useSaasIssueList({ scope: 'all', page, pageSize: 20 })
  const items = query.data?.data?.items ?? []

  return (
    <section className='space-y-4 rounded-xl border border-border/80 bg-surface p-5 sm:p-6'>
      <AdminSectionTitle
        title={translate('oversight.saasIssues')}
        hint={translate('oversight.readOnly.readOnlyBadge')}
      />
      <AdminQueryState query={query}>
        {items.length === 0 ? (
          <WorkspaceEmptyState icon={MessageSquareWarning} title={translate('oversight.readOnly.noSaasIssues')} />
        ) : (
          <ul className='space-y-3'>
            {items.map((issue) => {
              const unassigned = issue.assignedItAdmin === null
              return (
                <li
                  key={issue.id}
                  className={`rounded-lg border p-4 ${unassigned ? 'border-warning/50 bg-warning/10' : 'border-border/70 bg-surface'}`}
                >
                  <div className='flex flex-wrap items-start justify-between gap-3'>
                    <div className='space-y-1'>
                      <p className='font-medium'>
                        <span className='font-mono text-xs text-muted-foreground'>{issue.code}</span> {issue.title}
                      </p>
                      <p className='text-sm text-muted-foreground'>
                        {issue.plan.applicationName} · {issue.plan.planName}
                      </p>
                      <p className='text-xs text-muted-foreground'>
                        {translate('oversight.readOnly.reporter')}: {issue.reporter.fullName}
                        {' · '}
                        {translate('oversight.readOnly.responseDueOn')}:{' '}
                        <span className='font-mono tabular-nums'>{formatDate(issue.responseDueOn)}</span>
                        {issue.assignedItAdmin
                          ? ` · ${translate('oversight.readOnly.responsibleItAdmin')}: ${issue.assignedItAdmin.fullName}`
                          : ''}
                      </p>
                    </div>
                    <div className='flex flex-wrap gap-1.5'>
                      {unassigned && (
                        <span className='inline-flex items-center gap-1 rounded-md bg-warning/20 px-2.5 py-1 text-xs font-medium text-warning-ink'>
                          <AlertTriangle aria-hidden className='size-3.5' strokeWidth={1.5} />
                          {translate('oversight.readOnly.unassignedItAdmin')}
                        </span>
                      )}
                      {issue.overdue && (
                        <span className='inline-flex items-center rounded-md bg-danger/15 px-2.5 py-1 text-xs font-medium text-danger'>
                          {translate('oversight.readOnly.deviceOverdue')}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <AdminPagination
          pagination={query.data?.data?.pagination}
          disabled={query.isFetching}
          onPageChange={setPage}
        />
      </AdminQueryState>
    </section>
  )
}
