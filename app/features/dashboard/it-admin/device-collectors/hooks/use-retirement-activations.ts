import { useQuery } from '@tanstack/react-query'
import {
  deviceActivationList,
  getDeviceActivationListQueryKey
} from '~/shared/api/generated/operations/devices/device-activation-list'

export const RETIREMENT_ACTIVATION_DECISION_LIMIT = 50

/** Retirement must account for every open license before any can be released. */
export function useRetirementActivations(deviceId: string, enabled: boolean) {
  const params = { deviceId, state: 'OPEN' as const }
  return useQuery({
    queryKey: [...getDeviceActivationListQueryKey(params), 'retirement-all-pages'],
    enabled,
    retry: false,
    queryFn: async ({ signal }) => {
      const items = []
      for (let page = 1, totalPages = 1; page <= totalPages; page++) {
        const response = await deviceActivationList({ ...params, page, pageSize: 50 }, undefined, signal)
        if (!response.data) throw new Error('Missing device activation page')
        items.push(...response.data.items)
        totalPages = response.data.pagination.totalPages
      }
      return items
    }
  })
}
