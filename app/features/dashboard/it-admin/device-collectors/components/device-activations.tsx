import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  DeactivateDeviceActivationBodyDtoLicenseRelease,
  type DeviceActivationPageResponseDtoDataItemsItem,
  type DeviceDetailResponseDtoData
} from '~/shared/api/generated/model/devices'
import { useDeviceActivationList } from '~/shared/api/generated/operations/devices/device-activation-list'
import { deviceActivationDeactivate } from '~/shared/api/generated/operations/devices/device-activation-deactivate'
import { useItFormat as useWorkspaceFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { ItField, ItFormDialog, itButtonClass, itInputClass, itPrimaryClass } from '../../shared/components/it-form'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { useDeviceAccess } from '../hooks/use-device-access'
import { useDeviceFeedback } from '../hooks/use-device-feedback'
import { DevicePage } from './device-page'
import { DeviceActivationDialog } from './device-activation-dialog'
import { DeviceActivationMove } from './device-activation-move'

export function DeviceActivations({
  device,
  onClose
}: {
  device: NonNullable<DeviceDetailResponseDtoData>
  onClose: () => void
}) {
  const { t: translate } = useTranslation('itDevices')
  const { formatDate } = useWorkspaceFormat()
  const access = useDeviceAccess(device)
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const [moving, setMoving] = useState<DeviceActivationPageResponseDtoDataItemsItem>()
  const [deactivating, setDeactivating] = useState<DeviceActivationPageResponseDtoDataItemsItem>()
  const [releaseChoice, setReleaseChoice] = useState<DeactivateDeviceActivationBodyDtoLicenseRelease>(
    DeactivateDeviceActivationBodyDtoLicenseRelease.RETURN_TO_LOT
  )

  const query = useDeviceActivationList({ deviceId: device.id, page, pageSize: 20 })
  const data = query.data?.data
  const feedback = useDeviceFeedback(device.id, device.registrationId, () => setDeactivating(undefined))

  const deactivateMutation = useMutation({
    retry: false,
    mutationFn: (item: DeviceActivationPageResponseDtoDataItemsItem) =>
      deviceActivationDeactivate(
        item.id,
        item.plan.keyBinding === 'DEVICE_KEY' ? { licenseRelease: releaseChoice } : {}
      ),
    ...feedback
  })

  return (
    <DevicePage
      title={`${device.assetCode} · ${translate('activations')}`}
      backLabel={translate('backToDevice')}
      onBack={onClose}
    >
      {access.canActivate && (
        <div className='flex justify-end'>
          <button type='button' className={itPrimaryClass} onClick={() => setCreating(true)}>
            {translate('activateSoftware')}
          </button>
        </div>
      )}
      <ItQueryState query={query}>
        {data?.items.length ? (
          <div className='space-y-3'>
            {data.items.map((item) => {
              const isOpen = !item.deactivatedOn
              return (
                <article
                  key={item.id}
                  className='flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4'
                >
                  <div className='space-y-1'>
                    <p className='font-medium'>
                      {item.application.name} · {item.plan.name}
                    </p>
                    <p className='text-xs text-muted-foreground'>
                      {translate(`keyBindings.${item.plan.keyBinding}`, { defaultValue: item.plan.keyBinding })}
                      {item.licenseKey ? ` · ${item.licenseKey.masked}` : ''} ·{' '}
                      {translate(`activationOrigins.${item.origin}`, { defaultValue: item.origin })} ·{' '}
                      {formatDate(item.activatedOn)}
                    </p>
                    <p className='text-xs text-muted-foreground'>
                      {translate(isOpen ? 'activationStates.OPEN' : 'activationStates.CLOSED')}
                      {item.overActivationCap && (
                        <span className='ml-2 inline-flex rounded bg-warning/15 px-1.5 py-0.5 text-warning-ink'>
                          {translate('stopOverdue')}
                        </span>
                      )}
                    </p>
                  </div>
                  {isOpen && access.canManageActivations && (
                    <div className='flex flex-wrap gap-2'>
                      {item.plan.keyBinding === 'DEVICE_KEY' && (
                        <button type='button' className={itButtonClass} onClick={() => setMoving(item)}>
                          {translate('moveActivation')}
                        </button>
                      )}
                      <button
                        type='button'
                        className={itButtonClass}
                        onClick={() => {
                          setReleaseChoice(DeactivateDeviceActivationBodyDtoLicenseRelease.RETURN_TO_LOT)
                          setDeactivating(item)
                        }}
                      >
                        {translate('deactivateSoftware')}
                      </button>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
      {data && (
        <ItPagination
          page={page}
          total={data.pagination.totalItems}
          pageSize={20}
          onChange={setPage}
          disabled={query.isFetching}
        />
      )}
      {creating && <DeviceActivationDialog deviceId={device.id} onClose={() => setCreating(false)} />}
      {moving && (
        <DeviceActivationMove sourceDeviceId={device.id} activation={moving} onClose={() => setMoving(undefined)} />
      )}
      {deactivating && (
        <ItFormDialog
          title={translate('deactivateSoftware')}
          onClose={() => setDeactivating(undefined)}
          pending={deactivateMutation.isPending}
          danger
          submitLabel={translate('deactivateSoftware')}
          onSubmit={(event) => {
            event.preventDefault()
            if (!deactivateMutation.isPending) deactivateMutation.mutate(deactivating)
          }}
        >
          <p className='text-sm text-muted-foreground'>
            {deactivating.application.name} · {deactivating.plan.name}
          </p>
          {deactivating.plan.keyBinding === 'DEVICE_KEY' && (
            <ItField label={translate('activationDecisions')}>
              <select
                className={itInputClass}
                value={releaseChoice}
                onChange={(event) =>
                  setReleaseChoice(event.target.value as DeactivateDeviceActivationBodyDtoLicenseRelease)
                }
              >
                {Object.values(DeactivateDeviceActivationBodyDtoLicenseRelease).map((choice) => (
                  <option key={choice} value={choice}>
                    {translate(`activationReleaseChoice.${choice}`)}
                  </option>
                ))}
              </select>
            </ItField>
          )}
        </ItFormDialog>
      )}
    </DevicePage>
  )
}
