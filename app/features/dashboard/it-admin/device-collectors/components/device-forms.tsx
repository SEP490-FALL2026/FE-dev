import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  DeviceCreateBodyDtoDeviceType,
  HolderChangeBodyDtoSoftwareRemovalOutcome
} from '~/shared/api/generated/model/devices'
import { useDeviceGet } from '~/shared/api/generated/operations/devices/device-get'
import { deviceCreate } from '~/shared/api/generated/operations/devices/device-create'
import { deviceHolderChange } from '~/shared/api/generated/operations/devices/device-holder-change'
import { deviceRetire } from '~/shared/api/generated/operations/devices/device-retire'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { ItDirectoryLookup } from '../../shared/components/it-directory-lookup'
import { useDeviceFeedback } from '../hooks/use-device-feedback'
import { useDeviceAccess } from '../hooks/use-device-access'
import { ItQueryState } from '../../shared/components/it-query-state'

export function DeviceCreateDialog({ onClose }: { onClose: () => void }) {
  const { t: translate } = useTranslation('itDevices')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const access = useDeviceAccess()
  const [departmentId, setDepartmentId] = useState('')
  const [draft, setDraft] = useState({
    deviceType: DeviceCreateBodyDtoDeviceType.LAP,
    hostname: '',
    os: '',
    holderEmployeeId: '',
    handedOverOn: '',
    collectorInstalled: false
  })
  const feedback = useDeviceFeedback(undefined, undefined, onClose)
  const canCreate =
    access.authorized && (!draft.holderEmployeeId || access.managedDepartments.some((item) => item.id === departmentId))
  const mutation = useMutation({
    mutationFn: (body: Parameters<typeof deviceCreate>[0]) => deviceCreate(body),
    retry: false,
    ...feedback
  })
  return (
    <ItFormDialog
      wide
      title={translate('create')}
      onClose={onClose}
      pending={mutation.isPending}
      submitLabel={translate('create')}
      submitDisabled={!canCreate || !draft.hostname.trim() || !draft.os.trim()}
      onSubmit={(event) => {
        event.preventDefault()
        if (!canCreate || mutation.isPending || !draft.hostname.trim() || !draft.os.trim()) return
        const { handedOverOn, holderEmployeeId, collectorInstalled, ...body } = draft
        mutation.mutate({
          ...body,
          ...(holderEmployeeId
            ? { holderEmployeeId, collectorInstalled, ...(handedOverOn ? { handedOverOn } : {}) }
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
          {Object.values(DeviceCreateBodyDtoDeviceType).map((type) => (
            <option key={type} value={type}>
              {translate(`deviceTypes.${type}`)}
            </option>
          ))}
        </select>
      </ItField>
      {(['hostname', 'os', 'handedOverOn'] as const).map((field) => (
        <ItField key={field} label={translate(field)} hint={translate(`hints.${field}`)}>
          <input
            placeholder={translatePlaceholder(`device.${field}`)}
            className={itInputClass}
            value={draft[field]}
            required={field !== 'handedOverOn'}
            type={field === 'handedOverOn' ? 'date' : 'text'}
            maxLength={field === 'os' ? 60 : field === 'hostname' ? 63 : undefined}
            onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
          />
        </ItField>
      ))}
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
        <label className='flex min-h-11 items-center gap-2 text-sm'>
          <input
            type='checkbox'
            checked={draft.collectorInstalled}
            onChange={(event) => setDraft({ ...draft, collectorInstalled: event.target.checked })}
          />
          {translate('collectorInstalled')}
        </label>
      )}
    </ItFormDialog>
  )
}

export function DeviceActionDialog({
  device,
  action,
  onClose
}: {
  device: { id: string; registrationId: string | null }
  action: 'holder' | 'retire'
  onClose: () => void
}) {
  const { t: translate } = useTranslation('itDevices')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const [value, setValue] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [collectorInstalled, setCollectorInstalled] = useState(false)
  const [removal, setRemoval] = useState<HolderChangeBodyDtoSoftwareRemovalOutcome>()
  const [removalNote, setRemovalNote] = useState('')
  const detail = useDeviceGet(device.id, { query: { staleTime: 0, refetchOnMount: 'always', retry: false } })
  const access = useDeviceAccess(detail.data?.data)
  const needsRemoval = !!detail.data?.data?.holder
  const blocked =
    !value ||
    !detail.data?.data ||
    detail.isError ||
    detail.isFetching ||
    (action === 'retire'
      ? !access.canRetire
      : !access.canChangeHolder ||
        !access.managedDepartments.some((item) => item.id === departmentId) ||
        value === detail.data.data.holder?.id ||
        (needsRemoval && (!removal || (removal === 'NOT_REMOVABLE' && !removalNote.trim()))))
  const feedback = useDeviceFeedback(device.id, device.registrationId, onClose)
  const mutation = useMutation({
    mutationFn: async () =>
      action === 'holder'
        ? deviceHolderChange(device.id, {
            holderEmployeeId: value,
            collectorInstalled,
            ...(needsRemoval && removal
              ? { softwareRemoval: { outcome: removal, ...(removalNote.trim() ? { note: removalNote.trim() } : {}) } }
              : {})
          })
        : deviceRetire(device.id, { reason: value }),
    retry: false,
    ...feedback
  })
  return (
    <ItFormDialog
      title={translate(action)}
      onClose={onClose}
      pending={mutation.isPending}
      danger={action === 'retire'}
      submitLabel={translate(action)}
      submitDisabled={blocked}
      onSubmit={(event) => {
        event.preventDefault()
        if (value && !blocked && !mutation.isPending) mutation.mutate()
      }}
    >
      <ItQueryState query={detail}>{null}</ItQueryState>
      <ItQueryState query={access.me}>{null}</ItQueryState>
      {access.authorized && <ItQueryState query={access.departments}>{null}</ItQueryState>}
      {access.unplaced && <ItQueryState query={access.designation}>{null}</ItQueryState>}
      <p className='text-sm text-muted-foreground'>{translate(`hints.${action}`)}</p>
      {action === 'holder' ? (
        <>
          <ItDirectoryLookup
            departments={access.managedDepartments}
            onSelectDepartment={setDepartmentId}
            mode='employee'
            required
            label={translate('holderEmployeeId')}
            hint={translate('hints.holderEmployeeId')}
            value={value}
            onSelect={setValue}
          />
          <label className='flex min-h-11 items-center gap-2 text-sm'>
            <input
              type='checkbox'
              checked={collectorInstalled}
              onChange={(event) => setCollectorInstalled(event.target.checked)}
            />
            {translate('collectorInstalled')}
          </label>
          {needsRemoval && (
            <>
              <ItField label={translate('softwareRemoval')}>
                <select
                  required
                  className={itInputClass}
                  value={removal ?? ''}
                  onChange={(event) => setRemoval(event.target.value as HolderChangeBodyDtoSoftwareRemovalOutcome)}
                >
                  <option value=''>{translate('chooseRemoval')}</option>
                  {Object.values(HolderChangeBodyDtoSoftwareRemovalOutcome).map((outcome) => (
                    <option key={outcome} value={outcome}>
                      {translate(`removalOutcomes.${outcome}`)}
                    </option>
                  ))}
                </select>
              </ItField>
              <ItField label={translate('reason')}>
                <textarea
                  className={itInputClass}
                  value={removalNote}
                  required={removal === 'NOT_REMOVABLE'}
                  maxLength={1000}
                  onChange={(event) => setRemovalNote(event.target.value)}
                />
              </ItField>
            </>
          )}
        </>
      ) : (
        <ItField label={translate('reason')} hint={translate('hints.reason')}>
          <input
            placeholder={translatePlaceholder('reason')}
            className={itInputClass}
            required
            maxLength={1000}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </ItField>
      )}
    </ItFormDialog>
  )
}
