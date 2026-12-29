import { useTranslation } from 'react-i18next'
import type { MyDevicePageResponseDtoDataItemsItem } from '~/shared/api/generated/model/my-devices/myDevicePageResponseDtoDataItemsItem'
import { AcknowledgementBlock, AcknowledgementState } from '../enums/acknowledgement-state'
import { needsReacknowledgement } from '../device-consent'
import { DeviceValue } from './device-privacy-ui'

export function DeviceConsentStatus({
  device,
  detail = false
}: {
  device: MyDevicePageResponseDtoDataItemsItem
  detail?: boolean
}) {
  const { t: translate } = useTranslation('devicePrivacy')
  const state = device.acknowledgementState
  const tone =
    state === AcknowledgementState.ACKNOWLEDGED
      ? 'bg-success/10 text-success-ink'
      : state === AcknowledgementState.UNACKNOWLEDGED
        ? 'bg-warning/10 text-warning-ink'
        : 'bg-surface-subtle text-muted-foreground'
  const renew = needsReacknowledgement(device)
  return (
    <div className='min-w-0 space-y-1 text-xs text-muted-foreground'>
      <span className={`inline-flex max-w-full rounded-md px-2 py-1 font-medium ${tone}`}>
        {renew ? translate('reacknowledge') : <DeviceValue value={state} />}
      </span>
      {device.acknowledgedVersionNumber != null && (
        <p>
          {translate(renew ? 'previousVersion' : 'acknowledgedVersion', { version: device.acknowledgedVersionNumber })}
        </p>
      )}
      {detail && renew && <p className='text-warning-ink'>{translate('collectionPaused')}</p>}
      {detail && state === AcknowledgementState.STOPPED && !device.endedAt && <p>{translate('resumeHint')}</p>}
      {!detail && device.stopRequestPending && <p>{translate('stopRequest.pending')}</p>}
      {device.blockedReason && device.blockedReason !== AcknowledgementBlock.ALREADY_ACKNOWLEDGED && (
        <p>
          <DeviceValue value={device.blockedReason} blocked />
        </p>
      )}
    </div>
  )
}
