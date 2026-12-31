import type { MyDevicePageResponseDtoDataItemsItem } from '~/shared/api/generated/model/my-devices/myDevicePageResponseDtoDataItemsItem'
import { AcknowledgementState } from './enums/acknowledgement-state'

export function needsReacknowledgement(device: MyDevicePageResponseDtoDataItemsItem) {
  return device.acknowledgementState === AcknowledgementState.UNACKNOWLEDGED && device.acknowledgedVersionNumber != null
}

export function canConfirmNotice(device: MyDevicePageResponseDtoDataItemsItem) {
  return (
    !device.endedAt &&
    device.canAcknowledge &&
    device.blockedReason === null &&
    (device.acknowledgementState === AcknowledgementState.UNACKNOWLEDGED ||
      device.acknowledgementState === AcknowledgementState.STOPPED)
  )
}
