import { ItDateInput } from '~/features/dashboard/it-admin/shared/components/it-date-input'
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { DeviceInitialRecordBodyDtoDeviceType } from '~/shared/api/generated/model/devices'
import { deviceInitialRecordCreate } from '~/shared/api/generated/operations/devices/device-initial-record-create'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { ItDirectoryLookup } from '../../shared/components/it-directory-lookup'
import { ItQueryState } from '../../shared/components/it-query-state'
import { useDeviceAccess } from '../hooks/use-device-access'
import { useDeviceFeedback } from '../hooks/use-device-feedback'

export function DeviceInitialRecordDialog({ onClose }: { onClose: () => void }) {
  const { t: translate } = useTranslation('itDevices')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const access = useDeviceAccess()
  const [departmentId, setDepartmentId] = useState('')
  const [draft, setDraft] = useState({
    deviceType: DeviceInitialRecordBodyDtoDeviceType.LAP,
    assetCode: '',
    hostname: '',
    os: '',
    serialNumber: '',
    holderEmployeeId: '',
    handedOverOn: '',
    collectorInstalled: false
  })
  const feedback = useDeviceFeedback(undefined, undefined, onClose)
  const canCreate =
    access.authorized && (!draft.holderEmployeeId || access.managedDepartments.some((item) => item.id === departmentId))
  const mutation = useMutation({
    mutationFn: (body: Parameters<typeof deviceInitialRecordCreate>[0]) => deviceInitialRecordCreate(body),
    retry: false,
    ...feedback
  })
  const valid = canCreate && !!draft.hostname.trim() && !!draft.os.trim()
  return (
    <ItFormDialog
      wide
      title={translate('initialRecord')}
      onClose={onClose}
      pending={mutation.isPending}
      submitLabel={translate('save')}
      submitDisabled={!valid}
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || mutation.isPending) return
        const assetCode = draft.assetCode.trim()
        const serialNumber = draft.serialNumber.trim()
        mutation.mutate({
          deviceType: draft.deviceType,
          hostname: draft.hostname.trim(),
          os: draft.os.trim(),
          ...(assetCode ? { assetCode } : {}),
          ...(serialNumber ? { serialNumber } : {}),
          ...(draft.holderEmployeeId
            ? {
                holderEmployeeId: draft.holderEmployeeId,
                collectorInstalled: draft.collectorInstalled,
                ...(draft.handedOverOn ? { handedOverOn: draft.handedOverOn } : {})
              }
            : {})
        })
      }}
    >
      <ItQueryState query={access.me}>{null}</ItQueryState>
      {access.authorized && <ItQueryState query={access.departments}>{null}</ItQueryState>}
      <ItField label={translate('deviceType')}>
        <select
          className={itInputClass}
          value={draft.deviceType}
          onChange={(event) => setDraft({ ...draft, deviceType: event.target.value as typeof draft.deviceType })}
        >
          {Object.values(DeviceInitialRecordBodyDtoDeviceType).map((type) => (
            <option key={type} value={type}>
              {translate(`deviceTypes.${type}`)}
            </option>
          ))}
        </select>
      </ItField>
      <ItField label={translate('legacyAssetCode')} hint={translate('legacyAssetCodeHint')}>
        <input
          className={itInputClass}
          maxLength={64}
          value={draft.assetCode}
          onChange={(event) => setDraft({ ...draft, assetCode: event.target.value })}
        />
      </ItField>
      <ItField label={translate('hostname')} hint={translate('hints.hostname')}>
        <input
          placeholder={translatePlaceholder('device.hostname')}
          className={itInputClass}
          required
          maxLength={63}
          value={draft.hostname}
          onChange={(event) => setDraft({ ...draft, hostname: event.target.value })}
        />
      </ItField>
      <ItField label={translate('os')} hint={translate('hints.os')}>
        <input
          placeholder={translatePlaceholder('device.os')}
          className={itInputClass}
          required
          maxLength={60}
          value={draft.os}
          onChange={(event) => setDraft({ ...draft, os: event.target.value })}
        />
      </ItField>
      <ItField label={translate('serialNumber')}>
        <input
          className={itInputClass}
          maxLength={100}
          value={draft.serialNumber}
          onChange={(event) => setDraft({ ...draft, serialNumber: event.target.value })}
        />
      </ItField>
      <ItDirectoryLookup
        departments={access.managedDepartments}
        onSelectDepartment={setDepartmentId}
        mode='employee'
        label={translate('holderEmployeeId')}
        hint={translate('hints.holderEmployeeId')}
        value={draft.holderEmployeeId}
        onSelect={(holderEmployeeId) => setDraft((current) => ({ ...current, holderEmployeeId }))}
      />
      {draft.holderEmployeeId && (
        <>
          <ItField label={translate('handedOverOn')} hint={translate('hints.handedOverOn')}>
            <ItDateInput
              className={itInputClass}
              value={draft.handedOverOn}
              onChange={(event) => setDraft({ ...draft, handedOverOn: event.target.value })}
            />
          </ItField>
          <label className='flex min-h-11 items-center gap-2 text-sm'>
            <input
              type='checkbox'
              checked={draft.collectorInstalled}
              onChange={(event) => setDraft({ ...draft, collectorInstalled: event.target.checked })}
            />
            {translate('collectorInstalled')}
          </label>
        </>
      )}
    </ItFormDialog>
  )
}
