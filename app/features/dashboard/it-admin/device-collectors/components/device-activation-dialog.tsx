import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { usePlanList } from '~/shared/api/generated/operations/plans/plan-list'
import { useLicenseLotList } from '~/shared/api/generated/operations/license-lots'
import { useLicenseKeyList } from '~/shared/api/generated/operations/license-keys/license-key-list'
import { deviceActivationCreate } from '~/shared/api/generated/operations/devices/device-activation-create'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { ItQueryState } from '../../shared/components/it-query-state'
import { useDeviceFeedback } from '../hooks/use-device-feedback'

export function DeviceActivationDialog({ deviceId, onClose }: { deviceId: string; onClose: () => void }) {
  const { t: translate } = useTranslation('itDevices')
  const [planId, setPlanId] = useState('')
  const [lotId, setLotId] = useState('')
  const [licenseKeyId, setLicenseKeyId] = useState('')

  const plans = usePlanList({ provisioningType: 'K4', page: 1, pageSize: 100 })
  const devicePlans = (plans.data?.data?.items ?? []).filter(
    (plan) => plan.keyBinding === 'DEVICE_KEY' || plan.keyBinding === 'DEVICE_BUNDLED'
  )
  const selectedPlan = devicePlans.find((plan) => plan.id === planId)
  const isDeviceKey = selectedPlan?.keyBinding === 'DEVICE_KEY'

  const lots = useLicenseLotList({ planId, page: 1, pageSize: 100 }, { query: { enabled: !!planId && isDeviceKey } })
  const keys = useLicenseKeyList(
    { licenseLotId: lotId, withdrawn: 'false', page: 1, pageSize: 100 },
    { query: { enabled: !!lotId && isDeviceKey } }
  )
  const availableKeys = (keys.data?.data?.items ?? []).filter((key) => !key.withdrawnAt)

  const feedback = useDeviceFeedback(deviceId, undefined, onClose)
  const valid = !!selectedPlan && (!isDeviceKey || !!licenseKeyId)

  const mutation = useMutation({
    retry: false,
    mutationFn: () =>
      deviceActivationCreate(deviceId, {
        planId,
        ...(isDeviceKey && licenseKeyId ? { licenseKeyId } : {})
      }),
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
      wide
      title={translate('activateSoftware')}
      onClose={onClose}
      pending={mutation.isPending}
      submitLabel={translate('activateSoftware')}
      submitDisabled={!valid}
      onSubmit={(event) => {
        event.preventDefault()
        if (valid && !mutation.isPending) mutation.mutate()
      }}
    >
      <ItQueryState query={plans}>
        <ItField label={translate('selectPlan')}>
          <select
            required
            className={itInputClass}
            value={planId}
            onChange={(event) => {
              setPlanId(event.target.value)
              setLotId('')
              setLicenseKeyId('')
            }}
          >
            <option value=''>{translate('choosePlan')}</option>
            {devicePlans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.applicationName} · {plan.name} ({translate(`keyBindings.${plan.keyBinding ?? 'DEVICE_KEY'}`)})
              </option>
            ))}
          </select>
        </ItField>
      </ItQueryState>
      {selectedPlan?.keyBinding === 'DEVICE_BUNDLED' && (
        <p className='text-sm text-muted-foreground'>{translate('bundledNoKeyHint')}</p>
      )}
      {isDeviceKey && (
        <>
          <ItQueryState query={lots}>
            <ItField label={translate('selectLot')}>
              <select
                required
                className={itInputClass}
                value={lotId}
                onChange={(event) => {
                  setLotId(event.target.value)
                  setLicenseKeyId('')
                }}
              >
                <option value=''>{translate('chooseLot')}</option>
                {(lots.data?.data?.items ?? []).map((lot) => (
                  <option key={lot.id} value={lot.id}>
                    {lot.purchasedOn} · {lot.purpose} ({lot.free}/{lot.licenseCount})
                  </option>
                ))}
              </select>
            </ItField>
          </ItQueryState>
          {lotId && (
            <ItQueryState query={keys}>
              <ItField label={translate('selectKey')}>
                <select
                  required
                  className={itInputClass}
                  value={licenseKeyId}
                  onChange={(event) => setLicenseKeyId(event.target.value)}
                >
                  <option value=''>{translate('chooseKey')}</option>
                  {availableKeys.map((key) => (
                    <option key={key.id} value={key.id}>
                      {key.masked} ({key.activationsUsed}/{key.maxActivations})
                    </option>
                  ))}
                </select>
              </ItField>
            </ItQueryState>
          )}
        </>
      )}
    </ItFormDialog>
  )
}
