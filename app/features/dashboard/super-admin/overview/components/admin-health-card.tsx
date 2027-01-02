import { useTranslation } from 'react-i18next'
import type { SuperAdminWatchResponseDtoData } from '~/shared/api/generated/model/super-admin-watch'
import { ADMIN_WATCH_STATUS } from '../enums/admin-watch-status'

export function AdminHealthCard({ data }: { data?: SuperAdminWatchResponseDtoData }) {
  const { t: translate } = useTranslation('admin')
  const healthy = data?.status === ADMIN_WATCH_STATUS.HEALTHY
  return (
    <section className='admin-overview-surface p-5'>
      <h2 className='text-base font-semibold'>{translate('overview.redesign.accountHealth')}</h2>
      <div className='mt-3 flex flex-wrap items-center justify-between gap-2 text-sm'>
        {data?.holder && (
          <p className='min-w-0 [overflow-wrap:anywhere]'>
            <span className='sr-only'>{translate('overview.redesign.currentHolder')} </span>
            {data.holder.fullName}
          </p>
        )}
        <p className={`flex items-center gap-2 font-medium ${healthy ? 'text-success-ink' : 'text-warning-ink'}`}>
          <span aria-hidden className={`size-2 shrink-0 rounded-full ${healthy ? 'bg-success' : 'bg-warning'}`} />
          {translate(`overview.watchStates.${data?.status}`, { defaultValue: translate('unknown') })}
        </p>
      </div>
      {!healthy && data && (
        <p className='mt-2 text-sm text-muted-foreground'>{translate('overview.redesign.accountNeedsAttentionHint')}</p>
      )}
      <div className='space-y-2'>
        {Object.entries(data?.reasons ?? {})
          .filter(([, active]) => active)
          .map(([reason]) => (
            <p key={reason} className='mt-3 text-sm text-danger-ink'>
              {translate(`overview.reasons.${reason}`, { defaultValue: translate('unknown') })}
            </p>
          ))}
        {Object.entries(data?.warnings ?? {})
          .filter(([, active]) => active)
          .map(([warning]) => (
            <p key={warning} className='mt-3 text-sm text-warning-ink'>
              {translate(`overview.warnings.${warning}`, { defaultValue: translate('overview.warning') })}
            </p>
          ))}
      </div>
    </section>
  )
}
