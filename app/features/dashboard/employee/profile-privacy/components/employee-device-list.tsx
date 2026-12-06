import { ChevronRight, Monitor } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { AcknowledgementState } from '~/entities/device/enums/acknowledgement-state'
import { DeviceValue } from '~/entities/device/components/device-privacy-ui'
import type { MyDevicePageResponseDtoDataItemsItem } from '~/shared/api/generated/model/my-devices/myDevicePageResponseDtoDataItemsItem'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'

type Device = MyDevicePageResponseDtoDataItemsItem

export function EmployeeDeviceList({ items, onOpen }: { items: Device[]; onOpen: (item: Device) => void }) {
  const { t } = useTranslation('devicePrivacy')
  const { formatDate, formatDateTime } = useWorkspaceFormat()
  return (
    <ul aria-label={t('devices')} className='divide-y divide-border/60'>
      {items.map((item) => {
        const tone =
          item.acknowledgementState === AcknowledgementState.ACKNOWLEDGED
            ? 'bg-success/10 text-success-ink'
            : item.acknowledgementState === AcknowledgementState.UNACKNOWLEDGED
              ? 'bg-warning/10 text-warning-ink'
              : 'bg-surface-subtle text-muted-foreground'
        return (
          <li
            key={item.registrationId}
            className='flex min-w-0 flex-col gap-4 py-5 first:pt-1 last:pb-1 md:flex-row md:items-start md:gap-5'
          >
            <div className='flex min-w-0 items-start gap-3 flex-1'>
              <span className='grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-ink'>
                <Monitor aria-hidden className='size-5' strokeWidth={1.5} />
              </span>
              <div className='min-w-0'>
                <p id={`device-${item.registrationId}`} className='break-words text-sm font-semibold'>
                  {item.assetCode}
                </p>
                {item.hostname && item.hostname !== item.assetCode && (
                  <p className='mt-1 break-words text-sm text-muted-foreground'>{item.hostname}</p>
                )}
                {item.os && <p className='mt-1 break-words text-xs text-muted-foreground'>{item.os}</p>}
              </div>
            </div>
            <div className='w-36 min-w-0 shrink-0 text-sm'>
              <p className='text-xs text-muted-foreground'>{t('period')}</p>
              <p className='mt-1 tabular-nums'>{t('since', { date: formatDate(item.validFrom) })}</p>
              {item.endedAt && (
                <p className='mt-1 text-xs text-muted-foreground'>
                  {t('ended', { date: formatDateTime(item.endedAt) })}
                </p>
              )}
            </div>
            <div className='min-w-0 text-sm flex-1'>
              <p className='text-xs text-muted-foreground'>{t('acknowledgement')}</p>
              <p className={`mt-1 inline-flex max-w-full rounded-md px-2 py-1 text-xs font-medium ${tone}`}>
                <DeviceValue value={item.acknowledgementState} />
              </p>
              {item.acknowledgedVersionNumber !== null && (
                <p className='mt-1 text-xs text-muted-foreground'>
                  {t('acknowledgedVersion', { version: item.acknowledgedVersionNumber })}
                </p>
              )}
              {item.stopRequestPending && (
                <p className='mt-1 text-xs text-muted-foreground'>{t('stopRequest.pending')}</p>
              )}
              {item.blockedReason && item.blockedReason !== 'ALREADY_ACKNOWLEDGED' && (
                <p className='mt-1 text-xs text-muted-foreground'>
                  <DeviceValue value={item.blockedReason} blocked />
                </p>
              )}
            </div>
            <button
              type='button'
              onClick={() => onOpen(item)}
              aria-describedby={`device-${item.registrationId}`}
              className='inline-flex min-h-11 items-center justify-start gap-1 text-sm font-medium text-primary-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary shrink-0 md:justify-end'
            >
              {t('view')}
              <ChevronRight aria-hidden className='size-4' strokeWidth={1.5} />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
