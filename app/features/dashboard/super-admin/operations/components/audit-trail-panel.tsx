import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AuditEventListParams } from '~/shared/api/generated/model/audit'
import { useAuditActionList } from '~/shared/api/generated/operations/audit/audit-action-list'
import { useAuditEventList } from '~/shared/api/generated/operations/audit/audit-event-list'
import { useDashboardFormat } from '../../../dashboard-ui'
import { AdminField, adminInputClass, adminPrimaryClass } from '../../shared/components/admin-form'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { AdminEmpty, AdminQueryState } from '../../shared/components/admin-query-state'
import { AuditAiContent } from './audit-ai-content'
import { AuditEvidence } from './audit-evidence'

const firstPage = { page: 1, pageSize: 20 }
const auditActionParams = { page: 1, pageSize: 500 }
const auditRequest = { paramsSerializer: { indexes: null } }
const uuidPattern = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'
const uuid = new RegExp(`^${uuidPattern}$`)

export function AuditTrailPanel() {
  const { t } = useTranslation('admin')
  const { formatDateTime } = useDashboardFormat()
  const [filters, setFilters] = useState<AuditEventListParams>(firstPage)
  const [resourceType, setResourceType] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const catalog = useAuditActionList(auditActionParams)
  const events = useAuditEventList(filters, { request: auditRequest })
  const actions = catalog.data?.data?.items ?? []
  const actionLabels = new Map(actions.map(({ action, label }) => [action, label]))
  const resources = [...new Set(actions.map((item) => item.resourceType))].sort()
  const datesInvalid = Boolean(from && to && from >= to)

  return (
    <section className='space-y-4'>
      <form
        className='soft-panel grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3'
        onSubmit={(event) => {
          event.preventDefault()
          if (datesInvalid) return
          const form = new FormData(event.currentTarget)
          const value = (key: string) => String(form.get(key) ?? '').trim() || undefined
          const action = value('action')
          setFilters({
            ...firstPage,
            action: action ? [action] : undefined,
            resourceType: resourceType || undefined,
            resourceId: resourceType ? value('resourceId') : undefined,
            actorAppUserId: value('actor'),
            occurredFrom: from ? new Date(from).toISOString() : undefined,
            occurredTo: to ? new Date(to).toISOString() : undefined
          })
        }}
      >
        <AdminField label={t('oversight.audit.action')}>
          <select name='action' className={adminInputClass} disabled={catalog.isPending || catalog.isError}>
            <option value=''>{t('oversight.all')}</option>
            {actions.map(({ action, label }) => (
              <option key={action} value={action}>
                {label}
              </option>
            ))}
          </select>
        </AdminField>
        <AdminField label={t('oversight.audit.resource')}>
          <select
            className={adminInputClass}
            value={resourceType}
            onChange={(event) => setResourceType(event.target.value)}
          >
            <option value=''>{t('oversight.all')}</option>
            {resources.map((resource) => (
              <option key={resource} value={resource}>
                {resource}
              </option>
            ))}
          </select>
        </AdminField>
        <AdminField label={t('oversight.audit.resourceId')}>
          <input name='resourceId' className={adminInputClass} disabled={!resourceType} maxLength={200} />
        </AdminField>
        <AdminField label={t('oversight.audit.actor')}>
          <input name='actor' className={adminInputClass} pattern={uuidPattern} />
        </AdminField>
        <AdminField label={t('oversight.audit.from')}>
          <input
            className={adminInputClass}
            type='datetime-local'
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </AdminField>
        <AdminField
          label={t('oversight.audit.to')}
          error={datesInvalid ? t('oversight.audit.invalidDates') : undefined}
        >
          <input className={adminInputClass} type='datetime-local' value={to} onChange={(e) => setTo(e.target.value)} />
        </AdminField>
        <button className={`${adminPrimaryClass} justify-self-start`} type='submit' disabled={datesInvalid}>
          {t('oversight.audit.apply')}
        </button>
      </form>
      {catalog.isError && <AdminQueryState query={catalog}>{null}</AdminQueryState>}
      <AdminQueryState query={events}>
        {!events.data?.data?.items.length && <AdminEmpty />}
        <ul className='divide-y divide-border rounded-lg border border-border bg-surface'>
          {events.data?.data?.items.map((item) => {
            const invocation = item.action.startsWith('AI_INVOCATION.')
              ? item.resourceId
              : (item.after?.invocationId ?? item.before?.invocationId)
            return (
              <li key={item.id}>
                <details className='p-4'>
                  <summary className='cursor-pointer'>
                    <span className='font-medium'>{actionLabels.get(item.action) ?? item.action}</span>
                    <time className='ml-3 text-right font-mono text-sm text-muted-foreground tabular-nums'>
                      {formatDateTime(item.occurredAt)}
                    </time>
                  </summary>
                  <dl className='mt-3 grid gap-3 text-sm sm:grid-cols-2'>
                    <div>
                      <dt className='text-muted-foreground'>{t('oversight.audit.actor')}</dt>
                      <dd className='break-words'>{item.actorAppUserId ?? item.actorKind}</dd>
                    </div>
                    <div>
                      <dt className='text-muted-foreground'>{t('oversight.audit.resource')}</dt>
                      <dd className='break-words'>
                        {item.resourceType} · {item.resourceId}
                      </dd>
                    </div>
                    {(['before', 'after'] as const).map((field) => (
                      <div key={field} className='min-w-0'>
                        <dt className='text-muted-foreground'>{t(`oversight.audit.${field}`)}</dt>
                        <dd>
                          {item[field] === null ? (
                            t('none')
                          ) : (
                            <pre className='max-h-80 overflow-auto rounded-md bg-surface-subtle p-2'>
                              {JSON.stringify(item[field], null, 2)}
                            </pre>
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {uuid.test(item.resourceId) && (
                    <AuditEvidence resourceType={item.resourceType} ownerId={item.resourceId} />
                  )}
                  {typeof invocation === 'string' && uuid.test(invocation) && (
                    <AuditAiContent invocationId={invocation} />
                  )}
                </details>
              </li>
            )
          })}
        </ul>
        <AdminPagination
          pagination={events.data?.data?.pagination}
          onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
          disabled={events.isFetching}
        />
      </AdminQueryState>
    </section>
  )
}
