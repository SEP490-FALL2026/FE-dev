import { getDeviceListQueryKey } from '~/shared/api/generated/operations/devices/device-list'
import { getDeviceGetQueryKey } from '~/shared/api/generated/operations/devices/device-get'
import { getDeviceRegistrationListQueryKey } from '~/shared/api/generated/operations/devices/device-registration-list'
import { getDeviceHolderSoftwareListQueryKey } from '~/shared/api/generated/operations/devices/device-holder-software-list'
import { getDeviceActivationListQueryKey } from '~/shared/api/generated/operations/devices/device-activation-list'
import { getDeviceCredentialListQueryKey } from '~/shared/api/generated/operations/device-credentials/device-credential-list'
import { getDeviceReturnTaskListQueryKey } from '~/shared/api/generated/operations/device-return-tasks/device-return-task-list'
import { getMyDeviceListQueryKey } from '~/shared/api/generated/operations/my-devices/my-device-list'
import { getStockSummaryListQueryKey } from '~/shared/api/generated/operations/stock-summary/stock-summary-list'
import { getLicenseLotListQueryKey } from '~/shared/api/generated/operations/license-lots'
import { getLicenseKeyListQueryKey } from '~/shared/api/generated/operations/license-keys/license-key-list'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { getItEvidenceQueryKey } from '../../shared/components/it-evidence-files'
import { getDeviceUsageListQueryKey } from '~/shared/api/generated/operations/ai-usage/device-usage-list'
import { getDeviceToolStatusListQueryKey } from '~/shared/api/generated/operations/ai-tool-status/device-tool-status-list'

export function useDeviceFeedback(
  id?: string,
  registrationId?: string | null,
  onSuccess?: () => void,
  extraKeys: readonly (readonly unknown[])[] = []
) {
  return useItMutationFeedback(
    [
      getDeviceListQueryKey(),
      getMyDeviceListQueryKey(),
      getDeviceReturnTaskListQueryKey(),
      getDeviceActivationListQueryKey(),
      getStockSummaryListQueryKey(),
      getLicenseLotListQueryKey(),
      getLicenseKeyListQueryKey(),
      ...(id
        ? [
            getDeviceGetQueryKey(id),
            getDeviceRegistrationListQueryKey(id),
            getDeviceUsageListQueryKey(id),
            getDeviceToolStatusListQueryKey(id),
            getDeviceHolderSoftwareListQueryKey(id),
            getItEvidenceQueryKey('MANAGED_DEVICE', id)
          ]
        : []),
      ...(registrationId ? [getDeviceCredentialListQueryKey(registrationId)] : []),
      ...extraKeys
    ],
    onSuccess
  )
}
