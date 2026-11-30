import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { MyDevicePageResponseDtoDataItemsItem } from '~/shared/api/generated/model/my-devices'
import { StopRequestResponseDtoDataStopRequestState as StopState } from '~/shared/api/generated/model/device-stop-requests'
import { useMyDeviceStopRequestCreate } from '~/shared/api/generated/operations/device-stop-requests/my-device-stop-request-create'
import { getMyDeviceListQueryKey } from '~/shared/api/generated/operations/my-devices/my-device-list'
import { recordAdminRetryDelay, useAdminRetryDelay } from '~/shared/lib/use-retry-delay'
import { getDevicePrivacyError } from '../device-privacy-errors'
import { AcknowledgementState } from '../enums/acknowledgement-state'
import { DeviceButton } from './device-privacy-ui'

export function MyDeviceStopRequest({
  device,
  refreshing
}: {
  device: MyDevicePageResponseDtoDataItemsItem
  refreshing: boolean
}) {
  const { t: translate } = useTranslation('devicePrivacy')
  const client = useQueryClient()
  const lock = useRef(false)
  const [uncertain, setUncertain] = useState(false)
  const [checking, setChecking] = useState(false)
  const [completedAttempt, setCompletedAttempt] = useState(false)
  const retrySeconds = useAdminRetryDelay()
  const refresh = () => client.invalidateQueries({ queryKey: getMyDeviceListQueryKey() })
  const mutation = useMyDeviceStopRequestCreate({
    mutation: {
      retry: false,
      onSuccess: async (response) => {
        const result = response.data?.stopRequest
        if (
          !result?.id ||
          result.registrationId !== device.registrationId ||
          ![StopState.OPEN, StopState.INVALID].some((state) => state === result.state)
        ) {
          setUncertain(true)
          toast.error(translate('stopRequest.uncertain'), { id: 'device-stop-request' })
        } else {
          setCompletedAttempt(true)
          if (result.state === StopState.OPEN)
            toast.success(translate('stopRequest.sent'), { id: 'device-stop-request' })
          else
            toast.warning(
              translate(`stopRequest.invalid.${result.invalidReason}`, {
                defaultValue: translate('stopRequest.invalid.unknown')
              }),
              { id: 'device-stop-request' }
            )
        }
        await refresh()
      },
      onError: async (error) => {
        recordAdminRetryDelay(client, error)
        const failure = getDevicePrivacyError(error, true)
        setUncertain(failure.key === 'uncertain')
        toast.error(translate(failure.key === 'uncertain' ? 'stopRequest.uncertain' : `errors.${failure.key}`), {
          id: 'device-stop-request'
        })
        if (failure.status !== 429) await refresh()
      },
      onSettled: () => {
        lock.current = false
      }
    }
  })
  const eligible =
    !device.endedAt &&
    Object.values(AcknowledgementState).includes(device.acknowledgementState) &&
    device.acknowledgementState !== AcknowledgementState.STOPPED &&
    device.acknowledgementState !== AcknowledgementState.ENDED
  return (
    <section className='space-y-2 border-t border-border/60 pt-4'>
      <p className='text-sm text-muted-foreground'>
        {translate(device.stopRequestPending ? 'stopRequest.pending' : 'stopRequest.hint')}
      </p>
      <DeviceButton
        busy={mutation.isPending}
        disabled={
          !eligible ||
          refreshing ||
          device.stopRequestPending ||
          completedAttempt ||
          uncertain ||
          checking ||
          retrySeconds > 0
        }
        onClick={() => {
          if (
            lock.current ||
            !eligible ||
            refreshing ||
            device.stopRequestPending ||
            completedAttempt ||
            uncertain ||
            retrySeconds > 0
          )
            return
          lock.current = true
          mutation.mutate({ id: device.registrationId, data: {} })
        }}
      >
        {retrySeconds ? translate('retryIn', { count: retrySeconds }) : translate('stopRequest.action')}
      </DeviceButton>
      {uncertain && (
        <DeviceButton
          busy={checking}
          disabled={retrySeconds > 0}
          onClick={async () => {
            setChecking(true)
            try {
              await client.refetchQueries(
                { queryKey: getMyDeviceListQueryKey(), type: 'active' },
                { throwOnError: true }
              )
              setUncertain(false)
            } catch {
              toast.error(translate('errors.unavailable'), { id: 'device-stop-request' })
            } finally {
              setChecking(false)
            }
          }}
        >
          {translate('recheck')}
        </DeviceButton>
      )}
    </section>
  )
}
