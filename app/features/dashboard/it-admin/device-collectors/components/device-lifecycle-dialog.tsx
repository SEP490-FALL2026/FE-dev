import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  ConditionChangeBodyDtoCondition,
  DeviceAttributesBodyDtoDeviceType,
  DeviceReplacementBodyDtoActivationsItemAction,
  DeviceReturnBodyDtoCondition,
  DeviceReturnBodyDtoSoftwareRemovalOutcome,
  type DeviceDetailResponseDtoData
} from '~/shared/api/generated/model/devices'
import { deviceUpdate } from '~/shared/api/generated/operations/devices/device-update'
import { deviceReturn } from '~/shared/api/generated/operations/devices/device-return'
import { deviceConditionChange } from '~/shared/api/generated/operations/devices/device-condition-change'
import { deviceReplace } from '~/shared/api/generated/operations/devices/device-replace'
import { deviceVoid } from '~/shared/api/generated/operations/devices/device-void'
import { getDeviceGetQueryKey, useDeviceGet } from '~/shared/api/generated/operations/devices/device-get'
import { useDeviceList } from '~/shared/api/generated/operations/devices/device-list'
import { useDeviceHolderSoftwareList } from '~/shared/api/generated/operations/devices/device-holder-software-list'
import { useDeviceActivationList } from '~/shared/api/generated/operations/devices/device-activation-list'
import { ItField, ItFormDialog, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { ItQueryState } from '../../shared/components/it-query-state'
import { getItError } from '../../shared/hooks/it-errors'
import { useDeviceAccess } from '../hooks/use-device-access'
import { useDeviceFeedback } from '../hooks/use-device-feedback'
import { useItEvidenceUpload } from '../../shared/hooks/use-it-evidence-upload'
import { ItEvidenceUpload } from '../../shared/components/it-evidence-upload'

export type DeviceLifecycleAction = 'edit' | 'return' | 'condition' | 'replace' | 'void'

export function DeviceLifecycleDialog({
  device,
  action,
  onClose
}: {
  device: NonNullable<DeviceDetailResponseDtoData>
  action: DeviceLifecycleAction
  onClose: () => void
}) {
  const { t: translate } = useTranslation('itDevices')
  const upload = useItEvidenceUpload('DEVICE_EVIDENCE')
  const detail = useDeviceGet(device.id, { query: { staleTime: 0, refetchOnMount: 'always', retry: false } })
  const current = detail.data?.data ?? device
  const access = useDeviceAccess(current)

  const [hostname, setHostname] = useState(device.hostname)
  const [os, setOs] = useState(device.os)
  const [serialNumber, setSerialNumber] = useState(device.serialNumber ?? '')
  const [deviceType, setDeviceType] = useState<DeviceAttributesBodyDtoDeviceType>(device.deviceType)
  const [snapshotUpdatedAt, setSnapshotUpdatedAt] = useState(device.updatedAt)
  const [stale, setStale] = useState(false)
  const remoteChanged =
    action === 'edit' && Boolean(detail.data?.data && detail.data.data.updatedAt !== snapshotUpdatedAt)

  const [condition, setCondition] = useState<ConditionChangeBodyDtoCondition>(device.condition)
  const [note, setNote] = useState('')
  const [removal, setRemoval] = useState<DeviceReturnBodyDtoSoftwareRemovalOutcome | ''>('')
  const [removalNote, setRemovalNote] = useState('')
  const [replacementId, setReplacementId] = useState('')
  const [collectorInstalled, setCollectorInstalled] = useState(false)
  const [moveDecisions, setMoveDecisions] = useState<Record<string, DeviceReplacementBodyDtoActivationsItemAction>>({})

  const needsHolderSoftware = action === 'return' || action === 'replace'
  const holderSoftware = useDeviceHolderSoftwareList(
    device.id,
    { page: 1, pageSize: 50 },
    { query: { enabled: needsHolderSoftware } }
  )
  const replacements = useDeviceList(
    { custody: 'IN_STOCK', condition: 'USABLE', page: 1, pageSize: 100 },
    { query: { enabled: action === 'replace' } }
  )
  const stockDevices = (replacements.data?.data?.items ?? []).filter((item) => item.id !== device.id)
  const activations = useDeviceActivationList(
    { deviceId: device.id, state: 'OPEN', page: 1, pageSize: 50 },
    { query: { enabled: action === 'replace' } }
  )
  const keyedActivations = (activations.data?.data?.items ?? []).filter((item) => item.plan.keyBinding === 'DEVICE_KEY')

  const extraKeys = replacementId ? [getDeviceGetQueryKey(replacementId)] : []
  const baseFeedback = useDeviceFeedback(device.id, device.registrationId, onClose, extraKeys)

  const mutation = useMutation({
    retry: false,
    mutationFn: async () => {
      if (action === 'edit') {
        const trimmedSerial = serialNumber.trim()
        return deviceUpdate(device.id, {
          expectedUpdatedAt: snapshotUpdatedAt,
          hostname: hostname.trim(),
          os: os.trim(),
          serialNumber: trimmedSerial || null,
          deviceType
        })
      }
      if (action === 'condition') {
        return deviceConditionChange(device.id, {
          evidenceDocumentIds: upload.ids,
          condition,
          ...(note.trim() ? { note: note.trim() } : {})
        })
      }
      if (action === 'void')
        return deviceVoid(device.id, {
          evidenceDocumentIds: upload.ids,
          ...(note.trim() ? { reason: note.trim() } : {})
        })
      if (action === 'return') {
        return deviceReturn(device.id, {
          evidenceDocumentIds: upload.ids,
          condition: condition as DeviceReturnBodyDtoCondition,
          ...(note.trim() ? { conditionNote: note.trim() } : {}),
          softwareRemoval: {
            outcome: removal as DeviceReturnBodyDtoSoftwareRemovalOutcome,
            ...(removalNote.trim() ? { note: removalNote.trim() } : {})
          }
        })
      }
      return deviceReplace(device.id, {
        evidenceDocumentIds: upload.ids,
        replacementDeviceId: replacementId,
        condition,
        ...(note.trim() ? { conditionNote: note.trim() } : {}),
        softwareRemoval: {
          outcome: removal as DeviceReturnBodyDtoSoftwareRemovalOutcome,
          ...(removalNote.trim() ? { note: removalNote.trim() } : {})
        },
        collectorInstalled,
        ...(keyedActivations.length
          ? {
              activations: keyedActivations.map((item) => ({
                activationId: item.id,
                action: moveDecisions[item.id] ?? DeviceReplacementBodyDtoActivationsItemAction.STAY
              }))
            }
          : {})
      })
    },
    onSuccess: baseFeedback.onSuccess,
    onError: (error) => {
      upload.reject(error)
      if (getItError(error).code === 'DEVICE.STALE') setStale(true)
      baseFeedback.onError(error)
    }
  })

  const removalValid = !!removal
  const allowed =
    (action === 'edit' || upload.ready) &&
    !detail.isFetching &&
    !detail.isError &&
    ((action === 'edit' && access.canEdit && !stale && !remoteChanged && !!hostname.trim() && !!os.trim()) ||
      (action === 'condition' && access.canChangeCondition && condition !== current.condition) ||
      (action === 'void' && access.canVoid) ||
      (action === 'return' && access.canReturn && removalValid) ||
      (action === 'replace' &&
        access.canReplace &&
        !!replacementId &&
        removalValid &&
        !activations.isPending &&
        !activations.isError &&
        keyedActivations.every((item) => !!moveDecisions[item.id])))

  const titleKey =
    action === 'edit'
      ? 'editDevice'
      : action === 'return'
        ? 'returnToStock'
        : action === 'condition'
          ? 'changeCondition'
          : action === 'replace'
            ? 'replaceDevice'
            : 'voidDevice'

  return (
    <ItFormDialog
      wide
      title={translate(titleKey)}
      onClose={onClose}
      pending={mutation.isPending || upload.pending}
      danger={action === 'void'}
      submitLabel={translate(action === 'edit' ? 'saveChanges' : titleKey)}
      submitDisabled={!allowed}
      onSubmit={(event) => {
        event.preventDefault()
        if (allowed && !mutation.isPending) mutation.mutate()
      }}
    >
      <ItQueryState query={detail}>{null}</ItQueryState>
      {(stale || remoteChanged) && (
        <div
          role='status'
          className='flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3 text-sm'
        >
          <span>{translate('staleRemoteChanged')}</span>
          <button
            type='button'
            className={itButtonClass}
            onClick={async () => {
              const refreshed = await detail.refetch()
              const next = refreshed.data?.data ?? detail.data?.data
              if (next) {
                setHostname(next.hostname)
                setOs(next.os)
                setSerialNumber(next.serialNumber ?? '')
                setDeviceType(next.deviceType)
                setSnapshotUpdatedAt(next.updatedAt)
                setStale(false)
              }
            }}
          >
            {translate('staleReload')}
          </button>
        </div>
      )}
      {action === 'edit' && (
        <>
          <p className='text-sm text-muted-foreground'>
            {translate('assetCode')}: <span className='font-mono font-medium text-foreground'>{current.assetCode}</span>{' '}
            ({translate(`assetCodeOrigins.${current.assetCodeOrigin}`)})
          </p>
          <ItField label={translate('deviceType')}>
            <select
              className={itInputClass}
              value={deviceType}
              onChange={(event) => setDeviceType(event.target.value as DeviceAttributesBodyDtoDeviceType)}
            >
              {Object.values(DeviceAttributesBodyDtoDeviceType).map((type) => (
                <option key={type} value={type}>
                  {translate(`deviceTypes.${type}`)}
                </option>
              ))}
            </select>
          </ItField>
          <ItField label={translate('hostname')}>
            <input
              className={itInputClass}
              required
              maxLength={63}
              value={hostname}
              onChange={(e) => setHostname(e.target.value)}
            />
          </ItField>
          <ItField label={translate('os')}>
            <input
              className={itInputClass}
              required
              maxLength={60}
              value={os}
              onChange={(e) => setOs(e.target.value)}
            />
          </ItField>
          <ItField label={translate('serialNumber')}>
            <input
              className={itInputClass}
              maxLength={100}
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
            />
          </ItField>
        </>
      )}
      {action === 'void' && (
        <>
          <p className='text-sm text-muted-foreground'>{translate('voidWarning')}</p>
          <ItField label={translate('voidReasonOptional')}>
            <textarea
              className={itInputClass}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </ItField>
        </>
      )}
      {(action === 'condition' || action === 'return' || action === 'replace') && (
        <>
          {action === 'replace' && (
            <ItQueryState query={replacements}>
              <ItField label={translate('replacementDevice')}>
                <select
                  required
                  className={itInputClass}
                  value={replacementId}
                  onChange={(event) => setReplacementId(event.target.value)}
                >
                  <option value=''>{translate('chooseReplacement')}</option>
                  {stockDevices.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.assetCode} · {item.hostname}
                    </option>
                  ))}
                </select>
              </ItField>
              {!stockDevices.length && (
                <p className='text-xs text-muted-foreground'>{translate('noReplacementAvailable')}</p>
              )}
            </ItQueryState>
          )}
          <ItField label={translate('condition')}>
            <select
              className={itInputClass}
              value={condition}
              onChange={(event) => setCondition(event.target.value as ConditionChangeBodyDtoCondition)}
            >
              {Object.values(ConditionChangeBodyDtoCondition).map((value) => (
                <option key={value} value={value}>
                  {translate(`conditions.${value}`)}
                </option>
              ))}
            </select>
          </ItField>
          <ItField label={translate('conditionNoteOptional')}>
            <textarea
              className={itInputClass}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </ItField>
        </>
      )}
      {needsHolderSoftware && (
        <>
          <ItQueryState query={holderSoftware}>
            <div className='rounded-md border border-border bg-surface-subtle p-3 text-sm'>
              <p className='font-medium'>{translate('holderPersonalSoftware')}</p>
              {holderSoftware.data?.data?.items.length ? (
                <ul className='mt-2 list-disc space-y-1 pl-5 text-xs text-muted-foreground'>
                  {holderSoftware.data.data.items.map((item) => (
                    <li key={item.assignmentId}>
                      {item.applicationName} · {item.planName}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className='mt-1 text-xs text-muted-foreground'>{translate('noHolderSoftware')}</p>
              )}
            </div>
          </ItQueryState>
          {action === 'return' && (
            <p className='text-xs text-muted-foreground'>{translate('activationsStayOnReturn')}</p>
          )}
          <ItField label={translate('softwareRemoval')}>
            <select
              required
              className={itInputClass}
              value={removal}
              onChange={(e) => setRemoval(e.target.value as DeviceReturnBodyDtoSoftwareRemovalOutcome | '')}
            >
              <option value=''>{translate('chooseRemoval')}</option>
              {Object.values(DeviceReturnBodyDtoSoftwareRemovalOutcome).map((value) => (
                <option key={value} value={value}>
                  {translate(`removalOutcomes.${value}`)}
                </option>
              ))}
            </select>
          </ItField>
          <ItField label={translate('noteOptional')}>
            <textarea
              className={itInputClass}
              maxLength={1000}
              value={removalNote}
              onChange={(e) => setRemovalNote(e.target.value)}
            />
          </ItField>
        </>
      )}
      {action === 'replace' && (
        <>
          <label className='flex min-h-11 items-center gap-2 text-sm'>
            <input
              type='checkbox'
              checked={collectorInstalled}
              onChange={(event) => setCollectorInstalled(event.target.checked)}
            />
            {translate('collectorInstalled')}
          </label>
          <ItQueryState query={activations}>
            {keyedActivations.length > 0 && (
              <div className='space-y-3 rounded-md border border-border p-3'>
                <p className='text-sm font-medium'>{translate('activationDecisions')}</p>
                {keyedActivations.map((item) => (
                  <ItField key={item.id} label={`${item.application.name} · ${item.plan.name}`}>
                    <select
                      required
                      className={itInputClass}
                      value={moveDecisions[item.id] ?? ''}
                      onChange={(event) =>
                        setMoveDecisions((prev) => ({
                          ...prev,
                          [item.id]: event.target.value as DeviceReplacementBodyDtoActivationsItemAction
                        }))
                      }
                    >
                      <option value=''>{translate('chooseRemoval')}</option>
                      {Object.values(DeviceReplacementBodyDtoActivationsItemAction).map((choice) => (
                        <option key={choice} value={choice}>
                          {translate(`activationMoveChoice.${choice}`)}
                        </option>
                      ))}
                    </select>
                  </ItField>
                ))}
              </div>
            )}
          </ItQueryState>
        </>
      )}
      {action !== 'edit' && <ItEvidenceUpload upload={upload} disabled={mutation.isPending} />}
    </ItFormDialog>
  )
}
