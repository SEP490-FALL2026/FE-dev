import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { DeviceActivationPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/devices'
import { useDeviceList } from '~/shared/api/generated/operations/devices/device-list'
import { getDeviceGetQueryKey } from '~/shared/api/generated/operations/devices/device-get'
import { deviceActivationMove } from '~/shared/api/generated/operations/devices/device-activation-move'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { ItQueryState } from '../../shared/components/it-query-state'
import { useDeviceFeedback } from '../hooks/use-device-feedback'

export function DeviceActivationMove({
  sourceDeviceId,
  activation,
  onClose
}: {
  sourceDeviceId: string
  activation: DeviceActivationPageResponseDtoDataItemsItem
  onClose: () => void
}) {
  const { t: translate } = useTranslation('itDevices')
  const [targetDeviceId, setTargetDeviceId] = useState('')
  const devices = useDeviceList({ condition: 'USABLE', page: 1, pageSize: 100 })
  const eligibleTargets = (devices.data?.data?.items ?? []).filter(
    (item) => item.id !== sourceDeviceId && (item.custody === 'IN_STOCK' || item.custody === 'ASSIGNED')
  )
  const feedback = useDeviceFeedback(
    sourceDeviceId,
    undefined,
    onClose,
    targetDeviceId ? [getDeviceGetQueryKey(targetDeviceId)] : []
  )
  const valid = activation.plan.keyBinding === 'DEVICE_KEY' && !!targetDeviceId

  const mutation = useMutation({
    retry: false,
    mutationFn: () => deviceActivationMove(activation.id, { targetDeviceId }),
    onSuccess: async (response) => {
      await feedback.onSuccess()
      if (response.data?.overActivationCap) {
        toast.warning(
          translate('overActivationCapWarning', {
            used: response.data.activationsUsed ?? 0,
            max: response.data.maxActivations ?? 0
          }),
          { id: 'device-activation-cap-warning' }
        )
      }
    },
    onError: feedback.onError
  })

  return (
    <ItFormDialog
      title={translate('moveActivation')}
      onClose={onClose}
      pending={mutation.isPending}
      submitLabel={translate('moveActivation')}
      submitDisabled={!valid}
      onSubmit={(event) => {
        event.preventDefault()
        if (valid && !mutation.isPending) mutation.mutate()
      }}
    >
      <p className='text-sm text-muted-foreground'>
        {activation.application.name} · {activation.plan.name}
        {activation.licenseKey ? ` · ${activation.licenseKey.masked}` : ''}
      </p>
      <ItQueryState query={devices}>
        <ItField label={translate('targetDevice')}>
          <select
            required
            className={itInputClass}
            value={targetDeviceId}
            onChange={(event) => setTargetDeviceId(event.target.value)}
          >
            <option value=''>{translate('chooseTargetDevice')}</option>
            {eligibleTargets.map((item) => (
              <option key={item.id} value={item.id}>
                {item.assetCode} · {item.hostname} ({translate(`custodyStates.${item.custody}`)})
              </option>
            ))}
          </select>
        </ItField>
      </ItQueryState>
    </ItFormDialog>
  )
}
