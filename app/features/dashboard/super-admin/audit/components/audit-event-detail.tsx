import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import type { AuditEventPageResponseDtoDataItemsItem } from '~/shared/api/generated/model'
import { adminButtonClass } from '../../shared/components/admin-form'
import { useDashboardFormat } from '../../../dashboard-ui'
import { ProvisioningEvidencePanel } from './provisioning-evidence-panel'

export function AuditEventDetail({
  event,
  actionLabel,
  onClose
}: {
  event: AuditEventPageResponseDtoDataItemsItem
  actionLabel: string
  onClose: () => void
}) {
  const { t: translate } = useTranslation('admin')
  const { formatDateTime } = useDashboardFormat()
  const resourceTypes = translate('audit.resourceTypes', { returnObjects: true }) as Record<string, string>
  const actorKinds = translate('audit.actorKinds', { returnObjects: true }) as Record<string, string>
  return (
    <div
      role='dialog'
      aria-modal='true'
      aria-label={translate('audit.detailTitle')}
      className='fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]'
    >
      <div className='flex h-full w-full max-w-xl flex-col overflow-hidden border-l border-border bg-surface shadow-2xl'>
        <header className='flex items-center justify-between gap-4 border-b border-border/70 px-6 py-4'>
          <div>
            <h2 className='text-base font-semibold text-foreground'>{actionLabel}</h2>
            <p className='font-mono text-xs tabular-nums text-muted-foreground'>
              {event.action} · {formatDateTime(event.occurredAt)}
            </p>
          </div>
          <button type='button' className={adminButtonClass} aria-label={translate('close')} onClick={onClose}>
            <X aria-hidden className='size-4' strokeWidth={1.5} />
            {translate('close')}
          </button>
        </header>
        <div className='flex-1 space-y-5 overflow-y-auto p-6'>
          {event.resourceType === 'ProvisioningTask' && <ProvisioningEvidencePanel taskId={event.resourceId} />}
          <dl className='grid gap-3 rounded-xl border border-border/70 bg-surface-subtle/50 p-4 text-xs sm:grid-cols-2'>
            <div>
              <dt className='text-muted-foreground'>{translate('audit.resourceType')}</dt>
              <dd className='mt-1 font-medium text-foreground'>
                {resourceTypes[event.resourceType] ?? event.resourceType}
              </dd>
            </div>
            <div>
              <dt className='text-muted-foreground'>{translate('audit.resourceId')}</dt>
              <dd className='mt-1 font-mono tabular-nums text-foreground [overflow-wrap:anywhere]'>
                {event.resourceId}
              </dd>
            </div>
            <div>
              <dt className='text-muted-foreground'>{translate('audit.actor')}</dt>
              <dd className='mt-1 font-mono text-foreground [overflow-wrap:anywhere]'>
                {event.actorAppUserId ?? actorKinds[event.actorKind] ?? event.actorKind}
              </dd>
            </div>
            <div>
              <dt className='text-muted-foreground'>{translate('audit.correlationId')}</dt>
              <dd className='mt-1 font-mono tabular-nums text-foreground [overflow-wrap:anywhere]'>
                {event.correlationId}
              </dd>
            </div>
          </dl>
          {event.before && (
            <section className='space-y-2'>
              <h3 className='text-xs font-semibold uppercase tracking-wide text-muted-foreground'>
                {translate('audit.beforeState')}
              </h3>
              <pre className='max-h-60 overflow-auto rounded-lg border border-border/70 bg-surface-subtle p-3 font-mono text-xs'>
                {JSON.stringify(event.before, null, 2)}
              </pre>
            </section>
          )}
          {event.after && (
            <section className='space-y-2'>
              <h3 className='text-xs font-semibold uppercase tracking-wide text-muted-foreground'>
                {translate('audit.afterState')}
              </h3>
              <pre className='max-h-60 overflow-auto rounded-lg border border-border/70 bg-surface-subtle p-3 font-mono text-xs'>
                {JSON.stringify(event.after, null, 2)}
              </pre>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
