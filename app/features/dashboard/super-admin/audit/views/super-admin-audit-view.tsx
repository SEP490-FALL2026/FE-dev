import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Eye, FileSearch, X } from 'lucide-react'
import { useAuditActionList } from '~/shared/api/generated/operations/audit/audit-action-list'
import { useAuditEventList } from '~/shared/api/generated/operations/audit/audit-event-list'
import type {
  AuditActionPageResponseDtoDataItemsItem,
  AuditEventPageResponseDtoDataItemsItem
} from '~/shared/api/generated/model'
import { AdminField, adminButtonClass, adminInputClass } from '../../shared/components/admin-form'
import { AdminPageHeader, AdminSegmented } from '../../shared/components/admin-page-header'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminSelect } from '../../shared/components/admin-select'
import { WorkspaceEmptyState } from '~/shared/ui/workspace-empty-state'
import { useDashboardFormat } from '../../../dashboard-ui'
import { AuditEventDetail } from '../components/audit-event-detail'
import { ProvisioningEvidencePanel } from '../components/provisioning-evidence-panel'

type FilterMode = 'actions' | 'prefix'

function localDateBoundaryIso(value: string, addDays = 0): string {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day + addDays, 0, 0, 0, 0).toISOString()
}

export function SuperAdminAuditView() {
  const { t: translate } = useTranslation('admin')
  const { t: translateAccounts } = useTranslation('adminAccounts')
  const resourceTypes = translate('audit.resourceTypes', { returnObjects: true }) as Record<string, string>
  const actorKinds = translate('audit.actorKinds', { returnObjects: true }) as Record<string, string>
  const roleLabels = translateAccounts('roles', { returnObjects: true }) as Record<string, string>
  const { formatDateTime } = useDashboardFormat()
  const [searchParams, setSearchParams] = useSearchParams()
  const deepLinkedTaskId = searchParams.get('taskId')

  const [page, setPage] = useState(1)
  const [filterMode, setFilterMode] = useState<FilterMode>('prefix')
  const [selectedActions, setSelectedActions] = useState<string[]>([])
  const [actionPrefix, setActionPrefix] = useState('')
  const [resourceType, setResourceType] = useState('')
  const [resourceId, setResourceId] = useState('')
  const [occurredFrom, setOccurredFrom] = useState('')
  const [occurredTo, setOccurredTo] = useState('')
  const [selectedEvent, setSelectedEvent] = useState<AuditEventPageResponseDtoDataItemsItem | null>(null)

  const actionsQuery = useAuditActionList({ page: 1, pageSize: 500 })
  const actionCatalog = useMemo(() => actionsQuery.data?.data?.items ?? [], [actionsQuery.data?.data?.items])

  const actionMap = useMemo(() => {
    const map = new Map<string, AuditActionPageResponseDtoDataItemsItem>()
    for (const item of actionCatalog) map.set(item.action, item)
    return map
  }, [actionCatalog])

  const prefixOptions = useMemo(() => {
    const prefixes = new Set<string>()
    for (const item of actionCatalog) {
      const dotIndex = item.action.indexOf('.')
      if (dotIndex > 0) prefixes.add(item.action.slice(0, dotIndex + 1))
    }
    return Array.from(prefixes)
      .sort()
      .map((prefix) => ({ value: prefix, label: prefix }))
  }, [actionCatalog])

  const resourceTypeOptions = useMemo(() => {
    const types = new Set<string>()
    for (const item of actionCatalog) {
      if (item.resourceType) types.add(item.resourceType)
    }
    return Array.from(types)
      .sort()
      .map((type) => ({ value: type, label: type }))
  }, [actionCatalog])

  const actionOptions = useMemo(
    () =>
      actionCatalog.map((item) => ({
        value: item.action,
        label: `${item.label} (${item.action})`
      })),
    [actionCatalog]
  )

  const eventsQuery = useAuditEventList(
    {
      page,
      pageSize: 20,
      ...(filterMode === 'actions' && selectedActions.length > 0 ? { action: selectedActions } : {}),
      ...(filterMode === 'prefix' && actionPrefix ? { actionPrefix } : {}),
      ...(resourceType ? { resourceType } : {}),
      ...(resourceType && resourceId.trim() ? { resourceId: resourceId.trim() } : {}),
      ...(occurredFrom ? { occurredFrom: localDateBoundaryIso(occurredFrom, 0) } : {}),
      ...(occurredTo ? { occurredTo: localDateBoundaryIso(occurredTo, 1) } : {})
    },
    {
      request: {
        paramsSerializer: {
          serialize: (params) => {
            const serialized = new URLSearchParams()
            for (const [key, value] of Object.entries(params)) {
              if (value !== undefined && value !== null) {
                serialized.set(key, Array.isArray(value) ? value.join(',') : String(value))
              }
            }
            return serialized.toString()
          }
        }
      }
    }
  )

  const events = eventsQuery.data?.data?.items ?? []

  function toggleAction(actionValue: string) {
    if (!actionValue) return
    setPage(1)
    setSelectedActions((previous) => {
      if (previous.includes(actionValue)) return previous.filter((item) => item !== actionValue)
      if (previous.length >= 20) return previous
      return [...previous, actionValue]
    })
  }

  return (
    <div className='space-y-6'>
      <AdminPageHeader icon={FileSearch} title={translate('audit.title')} subtitle={translate('audit.subtitle')} />

      {deepLinkedTaskId && (
        <div className='space-y-3 rounded-xl border border-primary/30 bg-surface p-4 shadow-sm'>
          <div className='flex items-center justify-between gap-3'>
            <p className='font-mono text-xs tabular-nums text-muted-foreground'>
              {translate('audit.taskRef', { id: deepLinkedTaskId })}
            </p>
            <button
              type='button'
              className={adminButtonClass}
              onClick={() =>
                setSearchParams((previous) => {
                  const next = new URLSearchParams(previous)
                  next.delete('taskId')
                  return next
                })
              }
            >
              {translate('close')}
            </button>
          </div>
          <ProvisioningEvidencePanel taskId={deepLinkedTaskId} />
        </div>
      )}

      <section className='soft-panel space-y-4 p-4'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <span className='text-sm font-medium text-foreground'>{translate('audit.filterMode')}</span>
          <AdminSegmented
            label={translate('audit.filterMode')}
            value={filterMode}
            onChange={(nextMode) => {
              setFilterMode(nextMode)
              setPage(1)
            }}
            items={[
              { key: 'prefix', label: translate('audit.modePrefix') },
              { key: 'actions', label: translate('audit.modeActions') }
            ]}
          />
        </div>

        <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
          {filterMode === 'prefix' ? (
            <AdminField label={translate('audit.prefixLabel')}>
              <AdminSelect
                value={actionPrefix}
                clearable
                onChange={(next) => {
                  setActionPrefix(next)
                  setPage(1)
                }}
                options={prefixOptions}
                placeholder={translate('audit.prefixPlaceholder')}
              />
            </AdminField>
          ) : (
            <AdminField label={translate('audit.actionsLabel')}>
              <AdminSelect
                value=''
                onChange={toggleAction}
                options={actionOptions}
                placeholder={translate('audit.actionsPlaceholder')}
              />
            </AdminField>
          )}

          <AdminField label={translate('audit.resourceType')}>
            <AdminSelect
              value={resourceType}
              clearable
              onChange={(next) => {
                setResourceType(next)
                setPage(1)
              }}
              options={resourceTypeOptions}
              placeholder={translate('all')}
            />
          </AdminField>

          <AdminField label={translate('audit.resourceId')}>
            <input
              type='text'
              disabled={!resourceType}
              value={resourceId}
              placeholder={resourceType ? translate('audit.resourceIdPlaceholder') : translate('audit.resourceType')}
              className={adminInputClass}
              onChange={(event) => {
                setResourceId(event.target.value)
                setPage(1)
              }}
            />
          </AdminField>

          <div className='grid grid-cols-2 gap-2'>
            <AdminField label={translate('audit.occurredFrom')}>
              <input
                type='date'
                className={adminInputClass}
                value={occurredFrom}
                max={occurredTo || undefined}
                onChange={(event) => {
                  setOccurredFrom(event.target.value)
                  setPage(1)
                }}
              />
            </AdminField>
            <AdminField label={translate('audit.occurredTo')}>
              <input
                type='date'
                className={adminInputClass}
                value={occurredTo}
                min={occurredFrom || undefined}
                onChange={(event) => {
                  setOccurredTo(event.target.value)
                  setPage(1)
                }}
              />
            </AdminField>
          </div>
        </div>

        {filterMode === 'actions' && selectedActions.length > 0 && (
          <div className='flex flex-wrap gap-2'>
            {selectedActions.map((actionCode) => (
              <button
                key={actionCode}
                type='button'
                onClick={() => toggleAction(actionCode)}
                className='inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary-ink hover:bg-primary/20'
              >
                <span>{actionMap.get(actionCode)?.label ?? actionCode}</span>
                <X aria-hidden className='size-3.5' strokeWidth={1.75} />
              </button>
            ))}
          </div>
        )}
      </section>

      <AdminQueryState query={eventsQuery}>
        {!events.length ? (
          <WorkspaceEmptyState icon={FileSearch} title={translate('empty')} />
        ) : (
          <div className='overflow-x-auto rounded-xl border border-border/80 bg-surface shadow-[0_1px_2px_rgb(0_0_0/4%)]'>
            <table className='w-full min-w-[760px] border-collapse text-sm'>
              <thead>
                <tr className='border-b border-border/70 bg-surface-subtle/60 text-xs font-medium text-muted-foreground'>
                  <th className='px-4 py-3 text-left'>{translate('audit.action')}</th>
                  <th className='px-4 py-3 text-left'>{translate('audit.resource')}</th>
                  <th className='px-4 py-3 text-left'>{translate('audit.actor')}</th>
                  <th className='px-4 py-3 text-right'>{translate('audit.occurredAt')}</th>
                  <th className='sticky right-0 bg-surface-subtle/90 px-4 py-3 text-right'>{translate('actions')}</th>
                </tr>
              </thead>
              <tbody className='divide-y divide-border/40'>
                {events.map((eventItem) => {
                  const catalogItem = actionMap.get(eventItem.action)
                  return (
                    <tr key={eventItem.id} className='transition-colors hover:bg-surface-subtle/40'>
                      <td className='px-4 py-3 text-left'>
                        <p className='font-medium text-foreground'>{catalogItem?.label ?? eventItem.action}</p>
                        <p className='font-mono text-xs text-muted-foreground'>{eventItem.action}</p>
                      </td>
                      <td className='px-4 py-3 text-left'>
                        <p className='font-medium text-foreground'>
                          {resourceTypes[eventItem.resourceType] ?? eventItem.resourceType}
                        </p>
                        <p
                          className='max-w-48 truncate font-mono text-xs tabular-nums text-muted-foreground'
                          title={eventItem.resourceId}
                        >
                          {eventItem.resourceId}
                        </p>
                      </td>
                      <td className='px-4 py-3 text-left'>
                        <p className='text-foreground'>
                          {eventItem.actorRoles.length > 0
                            ? eventItem.actorRoles.map((role) => roleLabels[role] ?? role).join(', ')
                            : (actorKinds[eventItem.actorKind] ?? eventItem.actorKind)}
                        </p>
                        {eventItem.actorAppUserId && (
                          <p
                            className='max-w-40 truncate font-mono text-xs tabular-nums text-muted-foreground'
                            title={eventItem.actorAppUserId}
                          >
                            {eventItem.actorAppUserId}
                          </p>
                        )}
                      </td>
                      <td className='px-4 py-3 text-right font-mono text-xs tabular-nums text-muted-foreground'>
                        <time dateTime={eventItem.occurredAt}>{formatDateTime(eventItem.occurredAt)}</time>
                      </td>
                      <td className='sticky right-0 bg-surface px-4 py-3 text-right'>
                        <button
                          type='button'
                          className={adminButtonClass}
                          aria-label={translate('details')}
                          onClick={() => setSelectedEvent(eventItem)}
                        >
                          <Eye aria-hidden className='size-4' strokeWidth={1.5} />
                          {translate('details')}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <AdminPagination
          pagination={eventsQuery.data?.data?.pagination}
          disabled={eventsQuery.isFetching}
          onPageChange={setPage}
        />
      </AdminQueryState>

      {selectedEvent && (
        <AuditEventDetail
          event={selectedEvent}
          actionLabel={actionMap.get(selectedEvent.action)?.label ?? selectedEvent.action}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </div>
  )
}
