import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  DeviceCreateBodyDtoDeviceType,
  HolderChangeBodyDtoSoftwareRemovalOutcome,
  RetirementBodyDtoActivationDecisionsItemLicenseRelease,
  RetirementBodyDtoRetirementKind
} from '~/shared/api/generated/model/devices'
import { useDeviceGet } from '~/shared/api/generated/operations/devices/device-get'
import { deviceCreate } from '~/shared/api/generated/operations/devices/device-create'
import { deviceHolderChange } from '~/shared/api/generated/operations/devices/device-holder-change'
import { deviceRetire } from '~/shared/api/generated/operations/devices/device-retire'
import { usePlanList } from '~/shared/api/generated/operations/plans/plan-list'
import { ItDateInput, ItField, ItFormDialog, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { ItDirectoryLookup } from '../../shared/components/it-directory-lookup'
import { useDeviceFeedback } from '../hooks/use-device-feedback'
import { useDeviceAccess } from '../hooks/use-device-access'
import { RETIREMENT_ACTIVATION_DECISION_LIMIT, useRetirementActivations } from '../hooks/use-retirement-activations'
import { ItQueryState } from '../../shared/components/it-query-state'
import { useItEvidenceUpload } from '../../shared/hooks/use-it-evidence-upload'
import { ItEvidenceUpload } from '../../shared/components/it-evidence-upload'

export function DeviceCreateDialog({ onClose }: { onClose: () => void }) {
  const { t: translate } = useTranslation('itDevices')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const access = useDeviceAccess()
  const [departmentId, setDepartmentId] = useState('')
  const [bundledPlanIds, setBundledPlanIds] = useState<string[]>([])
  const [draft, setDraft] = useState({
    deviceType: DeviceCreateBodyDtoDeviceType.LAP,
    hostname: '',
    os: '',
    serialNumber: '',
    holderEmployeeId: '',
    handedOverOn: '',
    collectorInstalled: false
  })
  const plans = usePlanList(
    { provisioningType: 'K4', page: 1, pageSize: 100 },
    { query: { enabled: access.authorized, retry: false } }
  )
  const bundledPlans = (plans.data?.data?.items ?? []).filter((plan) => plan.keyBinding === 'DEVICE_BUNDLED')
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
        const { handedOverOn, holderEmployeeId, collectorInstalled, serialNumber, ...body } = draft
        mutation.mutate({
          ...body,
          ...(serialNumber.trim() ? { serialNumber: serialNumber.trim() } : {}),
          ...(bundledPlanIds.length ? { bundledPlanIds } : {}),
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
          {field === 'handedOverOn' ? (
            <ItDateInput
              className={itInputClass}
              value={draft[field]}
              onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
            />
          ) : (
            <input
              placeholder={translatePlaceholder(`device.${field}`)}
              className={itInputClass}
              value={draft[field]}
              required
              type='text'
              maxLength={field === 'os' ? 60 : 63}
              onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
            />
          )}
        </ItField>
      ))}
      <ItField label={translate('serialNumber')}>
        <input
          className={itInputClass}
          maxLength={100}
          value={draft.serialNumber}
          onChange={(event) => setDraft({ ...draft, serialNumber: event.target.value })}
        />
      </ItField>
      {bundledPlans.length > 0 && (
        <fieldset className='space-y-2 rounded-md border border-border p-3'>
          <legend className='px-1 text-sm font-medium'>{translate('bundledPlans')}</legend>
          <p className='text-xs text-muted-foreground'>{translate('bundledPlansHint')}</p>
          <div className='max-h-48 space-y-1 overflow-y-auto'>
            {bundledPlans.map((plan) => {
              const checked = bundledPlanIds.includes(plan.id)
              return (
                <label key={plan.id} className='flex min-h-10 items-center gap-2 text-sm'>
                  <input
                    type='checkbox'
                    checked={checked}
                    disabled={!checked && bundledPlanIds.length >= 20}
                    onChange={(event) =>
                      setBundledPlanIds((current) =>
                        event.target.checked
                          ? current.includes(plan.id)
                            ? current
                            : [...current, plan.id]
                          : current.filter((item) => item !== plan.id)
                      )
                    }
                  />
                  <span>
                    {plan.applicationName} · {plan.name}
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>
      )}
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
  const upload = useItEvidenceUpload('DEVICE_EVIDENCE')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const [value, setValue] = useState('')
  const [useOfficialId, setUseOfficialId] = useState(false)
  const [departmentId, setDepartmentId] = useState('')
  const [collectorInstalled, setCollectorInstalled] = useState(false)
  const [removal, setRemoval] = useState<HolderChangeBodyDtoSoftwareRemovalOutcome>()
  const [removalNote, setRemovalNote] = useState('')
  const [retirementKind, setRetirementKind] = useState<RetirementBodyDtoRetirementKind | ''>('')
  const [decisions, setDecisions] = useState<Record<string, RetirementBodyDtoActivationDecisionsItemLicenseRelease>>({})

  const detail = useDeviceGet(device.id, { query: { staleTime: 0, refetchOnMount: 'always', retry: false } })
  const access = useDeviceAccess(detail.data?.data)
  const activations = useRetirementActivations(device.id, action === 'retire' && access.authorized)
  const keyedActivations = (activations.data ?? []).filter((item) => item.plan.keyBinding === 'DEVICE_KEY')
  const needsRemoval = !!detail.data?.data?.holder
  const decisionsReady =
    keyedActivations.length <= RETIREMENT_ACTIVATION_DECISION_LIMIT &&
    keyedActivations.every((item) => !!decisions[item.id])
  const blocked =
    !upload.ready ||
    (action === 'holder' &&
      (!value || (useOfficialId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)))) ||
    !detail.data?.data ||
    detail.isError ||
    detail.isFetching ||
    (action === 'retire'
      ? !access.canRetire || !activations.isSuccess || activations.isFetching || !decisionsReady
      : !access.canChangeHolder ||
        (!needsRemoval && !access.managedDepartments.some((item) => item.id === departmentId)) ||
        value === detail.data.data.holder?.id ||
        (needsRemoval && !removal))
  const feedback = useDeviceFeedback(device.id, device.registrationId, onClose)
  const mutation = useMutation({
    mutationFn: async () =>
      action === 'holder'
        ? deviceHolderChange(device.id, {
            evidenceDocumentIds: upload.ids,
            holderEmployeeId: value,
            collectorInstalled,
            ...(needsRemoval && removal
              ? { softwareRemoval: { outcome: removal, ...(removalNote.trim() ? { note: removalNote.trim() } : {}) } }
              : {})
          })
        : deviceRetire(device.id, {
            evidenceDocumentIds: upload.ids,
            ...(value.trim() ? { reason: value.trim() } : {}),
            ...(retirementKind ? { retirementKind } : {}),
            ...(keyedActivations.length
              ? {
                  activationDecisions: keyedActivations.map((item) => ({
                    activationId: item.id,
                    licenseRelease: decisions[item.id]
                  }))
                }
              : {})
          }),
    retry: false,
    ...feedback,
    onError: (error) => {
      upload.reject(error)
      return feedback.onError(error)
    }
  })
  return (
    <ItFormDialog
      title={translate(action)}
      onClose={onClose}
      pending={mutation.isPending || upload.pending}
      danger={action === 'retire'}
      submitLabel={translate(action)}
      submitDisabled={blocked}
      onSubmit={(event) => {
        event.preventDefault()
        if (!blocked && !mutation.isPending) mutation.mutate()
      }}
    >
      <ItQueryState query={detail}>{null}</ItQueryState>
      <ItQueryState query={access.me}>{null}</ItQueryState>
      {access.authorized && <ItQueryState query={access.departments}>{null}</ItQueryState>}
      {access.unplaced && <ItQueryState query={access.designation}>{null}</ItQueryState>}
      {action === 'retire' && access.authorized && <ItQueryState query={activations}>{null}</ItQueryState>}
      <p className='text-sm text-muted-foreground'>{translate(`hints.${action}`)}</p>
      {action === 'holder' ? (
        <>
          {!useOfficialId ? (
            <ItDirectoryLookup
              departments={needsRemoval ? undefined : access.managedDepartments}
              onSelectDepartment={setDepartmentId}
              mode='employee'
              required
              label={translate('holderEmployeeId')}
              hint={translate('hints.holderEmployeeId')}
              value={value}
              onSelect={setValue}
            />
          ) : (
            <ItField label={translate('officialHolderId')} hint={translate('officialHolderIdHint')}>
              <input
                required
                className={itInputClass}
                value={value}
                onChange={(event) => setValue(event.target.value.trim())}
              />
            </ItField>
          )}
          {needsRemoval && (
            <button
              type='button'
              className={itButtonClass}
              onClick={() => {
                setValue('')
                setUseOfficialId((current) => !current)
              }}
            >
              {translate(useOfficialId ? 'chooseHolderFromDirectory' : 'enterOfficialHolderId')}
            </button>
          )}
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
              <ItField label={translate('noteOptional')}>
                <textarea
                  className={itInputClass}
                  value={removalNote}
                  maxLength={1000}
                  onChange={(event) => setRemovalNote(event.target.value)}
                />
              </ItField>
            </>
          )}
        </>
      ) : (
        <>
          <ItField label={translate('retirementKind')}>
            <select
              className={itInputClass}
              value={retirementKind}
              onChange={(event) => setRetirementKind(event.target.value as RetirementBodyDtoRetirementKind | '')}
            >
              <option value=''>{translate('retirementKinds.DISPOSED')}</option>
              {Object.values(RetirementBodyDtoRetirementKind).map((kind) => (
                <option key={kind} value={kind}>
                  {translate(`retirementKinds.${kind}`)}
                </option>
              ))}
            </select>
          </ItField>
          <ItField label={translate('noteOptional')} hint={translate('hints.reason')}>
            <input
              placeholder={translatePlaceholder('reason')}
              className={itInputClass}
              maxLength={1000}
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          </ItField>
          {keyedActivations.length > 0 && (
            <div className='space-y-3 rounded-md border border-border p-3'>
              <p className='text-sm font-medium'>{translate('activationDecisions')}</p>
              {keyedActivations.length > RETIREMENT_ACTIVATION_DECISION_LIMIT && (
                <p role='status' className='text-sm text-warning-ink'>
                  {translate('retirementActivationLimit')}
                </p>
              )}
              {keyedActivations.map((item) => (
                <ItField key={item.id} label={`${item.application.name} · ${item.plan.name}`}>
                  <select
                    required
                    className={itInputClass}
                    value={decisions[item.id] ?? ''}
                    onChange={(event) =>
                      setDecisions((current) => ({
                        ...current,
                        [item.id]: event.target.value as RetirementBodyDtoActivationDecisionsItemLicenseRelease
                      }))
                    }
                  >
                    <option value=''>{translate('chooseRemoval')}</option>
                    {Object.values(RetirementBodyDtoActivationDecisionsItemLicenseRelease).map((choice) => (
                      <option key={choice} value={choice}>
                        {translate(`activationReleaseChoice.${choice}`)}
                      </option>
                    ))}
                  </select>
                </ItField>
              ))}
            </div>
          )}
        </>
      )}
      <ItEvidenceUpload upload={upload} disabled={mutation.isPending} />
    </ItFormDialog>
  )
}
