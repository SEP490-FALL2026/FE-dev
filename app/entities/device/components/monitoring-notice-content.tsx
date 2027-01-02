import { useTranslation } from 'react-i18next'
import type { MonitoringNoticeResponseDtoData } from '~/shared/api/generated/model/monitoring-notices/monitoringNoticeResponseDtoData'

export function MonitoringNoticeContent({ notice }: { notice: NonNullable<MonitoringNoticeResponseDtoData> }) {
  const { t: translate } = useTranslation('devicePrivacy')
  return (
    <div className='space-y-4'>
      <p className='text-right font-mono text-sm tabular-nums'>
        {translate('version', { version: notice.versionNumber })}
      </p>
      <div className='space-y-1 rounded-lg border border-border/60 bg-surface-subtle p-4 text-sm'>
        <p className='font-medium'>{translate('accountIdentity')}</p>
        <p className='leading-relaxed'>
          {translate(notice.includesAccountIdentity ? 'identityIncluded' : 'identityExcluded')}
        </p>
      </div>
      <dl className='grid gap-5 sm:grid-cols-2'>
        {(['collected', 'notCollected', 'purpose', 'retention', 'stopRight'] as const).map((field) => (
          <div key={field} className='min-w-0 [overflow-wrap:anywhere]'>
            <dt className='text-sm font-medium'>{translate(field)}</dt>
            <dd className='mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground'>
              {notice[field]}
            </dd>
          </div>
        ))}
      </dl>
      <p className='text-sm'>
        {translate('includesToolStatus')}: {translate(notice.includesToolStatus ? 'yes' : 'no')}
      </p>
    </div>
  )
}
