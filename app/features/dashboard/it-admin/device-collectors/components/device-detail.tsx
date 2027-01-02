import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useDeviceGet } from '~/shared/api/generated/operations/devices/device-get'
import { deviceRegistrationCollectorEnable } from '~/shared/api/generated/operations/devices/device-registration-collector-enable'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { itButtonClass } from '../../shared/components/it-form'
import { DeviceHistory } from './device-history'
import { DeviceActionDialog } from './device-forms'
import { DeviceLifecycleDialog, type DeviceLifecycleAction } from './device-lifecycle-dialog'
import { DeviceActivations } from './device-activations'
import { CredentialList } from './credential-list'
import { DeviceResults } from './device-results'
import { useDeviceAccess } from '../hooks/use-device-access'
import { useDeviceFeedback } from '../hooks/use-device-feedback'
import { DeviceSection } from '../enums/device-section'
import { DevicePage } from './device-page'
import { RegistrationHistory } from './registration-history'
import { ItEvidenceFiles } from '../../shared/components/it-evidence-files'

export function DeviceDetail({
  fromReturns,
  id,
  onClose,
  section: controlledSection,
  registrationId,
  credentialBack,
  onNavigate
}: {
  fromReturns?: boolean
  id: string
  onClose: () => void
  section?: DeviceSection
  registrationId?: string
  credentialBack?: 'history'
  onNavigate?: (section: DeviceSection, registrationId?: string, credentialBack?: 'history') => void
}) {
  const { t: translate } = useTranslation('itDevices')
  const query = useDeviceGet(id)
  const device = query.data?.data
  const access = useDeviceAccess(device)
  const [action, setAction] = useState<'holder' | 'retire' | DeviceLifecycleAction>()
  const [localSection, setLocalSection] = useState<DeviceSection>('detail')
  const section = controlledSection ?? localSection
  const navigate = (next: DeviceSection, historyRegistrationId?: string, backTo?: 'history') => {
    if (onNavigate) onNavigate(next, historyRegistrationId, backTo)
    else setLocalSection(next)
  }
  const feedback = useDeviceFeedback(id, device?.registrationId)
  const enableCollector = useMutation({
    retry: false,
    mutationFn: (regId: string) => deviceRegistrationCollectorEnable(regId),
    ...feedback
  })
  const back = () => setAction(undefined)
  if (section === 'activations' && device)
    return <DeviceActivations device={device} onClose={() => navigate('detail')} />
  if (section === 'history')
    return (
      <RegistrationHistory
        id={id}
        onClose={() => navigate('detail')}
        onCredentials={(registration) => navigate('credentials', registration, 'history')}
      />
    )
  if (section === 'usage' || section === 'status' || section === 'rejections')
    return <DeviceResults id={id} kind={section} onClose={() => navigate('detail')} />
  const credentialsRegistration = registrationId ?? device?.registrationId
  if (section === 'credentials' && credentialsRegistration)
    return (
      <CredentialList
        deviceId={id}
        registrationId={credentialsRegistration}
        backLabel={translate(credentialBack === 'history' ? 'backToHistory' : 'backToDevice')}
        onClose={() => navigate(credentialBack === 'history' ? 'history' : 'detail')}
      />
    )
  if (device) {
    if (action === 'holder' || action === 'retire')
      return <DeviceActionDialog device={device} action={action} onClose={back} />
    if (action) return <DeviceLifecycleDialog device={device} action={action} onClose={back} />
  }
  return (
    <DevicePage
      title={device?.assetCode ?? translate('detail')}
      backLabel={translate(fromReturns ? 'backToReturns' : 'backToDevices')}
      onBack={onClose}
    >
      <ItQueryState query={query}>
        {device ? (
          <div className='space-y-5'>
            <DeviceHistory device={device} />
            <ItEvidenceFiles ownerKind='MANAGED_DEVICE' ownerId={id} />
            <ItQueryState query={access.me}>{null}</ItQueryState>
            {access.authorized && device.custody === 'ASSIGNED' && !access.unplaced && (
              <ItQueryState query={access.departments}>{null}</ItQueryState>
            )}
            {access.unplaced && <ItQueryState query={access.designation}>{null}</ItQueryState>}
            {device.custody === 'AWAITING_RETURN' && (
              <div role='status' className='rounded-lg border border-border bg-surface-subtle p-4 text-sm'>
                <p className='font-medium'>{translate('openReturnTask')}</p>
                {device.openReturnTask?.waiting && (
                  <p className='mt-1 text-muted-foreground'>{translate('returnWaitingNotice')}</p>
                )}
                {access.isSelfDeparting && <p className='mt-1 text-danger'>{translate('returnSelfBlocked')}</p>}
              </div>
            )}
            <section
              className='space-y-4 rounded-lg border border-border bg-surface p-5'
              aria-label={translate('deviceActions')}
            >
              <h3 className='text-base font-semibold'>{translate('deviceActions')}</h3>
              <div className='flex flex-wrap gap-2'>
                {access.canEdit && (
                  <button type='button' className={itButtonClass} onClick={() => setAction('edit')}>
                    {translate('editDevice')}
                  </button>
                )}
                {access.canChangeHolder && (
                  <button type='button' className={itButtonClass} onClick={() => setAction('holder')}>
                    {translate('holder')}
                  </button>
                )}
                {access.canReturn && (
                  <button type='button' className={itButtonClass} onClick={() => setAction('return')}>
                    {translate('returnToStock')}
                  </button>
                )}
                {access.canReplace && (
                  <button type='button' className={itButtonClass} onClick={() => setAction('replace')}>
                    {translate('replaceDevice')}
                  </button>
                )}
                {access.canChangeCondition && (
                  <button type='button' className={itButtonClass} onClick={() => setAction('condition')}>
                    {translate('changeCondition')}
                  </button>
                )}
                {access.canEnableCollector && device.registrationId && (
                  <button
                    type='button'
                    className={itButtonClass}
                    disabled={enableCollector.isPending}
                    onClick={() => {
                      if (!enableCollector.isPending && device.registrationId)
                        enableCollector.mutate(device.registrationId)
                    }}
                  >
                    {translate('enableCollector')}
                  </button>
                )}
                {access.canRetire && (
                  <button type='button' className={itButtonClass} onClick={() => setAction('retire')}>
                    {translate('retire')}
                  </button>
                )}
                {access.canVoid && (
                  <button type='button' className={itButtonClass} onClick={() => setAction('void')}>
                    {translate('voidDevice')}
                  </button>
                )}
                <button type='button' className={itButtonClass} onClick={() => navigate('activations')}>
                  {translate('activations')}
                </button>
                {device.registrationId && (
                  <button type='button' className={itButtonClass} onClick={() => navigate('credentials')}>
                    {translate('credentials')}
                  </button>
                )}
                {(['history', 'usage', 'status', 'rejections'] as const).map((kind) => (
                  <button key={kind} type='button' className={itButtonClass} onClick={() => navigate(kind)}>
                    {translate(kind)}
                  </button>
                ))}
              </div>
            </section>
          </div>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
    </DevicePage>
  )
}
