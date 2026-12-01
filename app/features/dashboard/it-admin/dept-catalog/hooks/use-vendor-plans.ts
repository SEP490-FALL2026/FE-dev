import { useQuery } from '@tanstack/react-query'
import {
  applicationList,
  getApplicationListQueryKey
} from '~/shared/api/generated/operations/applications/application-list'
import { planList, getPlanListQueryKey } from '~/shared/api/generated/operations/plans/plan-list'

/** No vendor filter exists on planList: read all pages before selecting the vendor's plans. */
export function useVendorPlans(vendorId: string) {
  return useQuery({
    queryKey: [...getPlanListQueryKey(), ...getApplicationListQueryKey(), 'vendor-k2', vendorId],
    enabled: !!vendorId,
    queryFn: async ({ signal }) => {
      const applications = []
      for (let page = 1, pages = 1; page <= pages; page++) {
        const response = await applicationList({ page, pageSize: 100, status: 'APPROVED' }, undefined, signal)
        if (!response.data) throw new Error('Missing application page')
        applications.push(...response.data.items.filter((item) => item.vendor?.id === vendorId))
        pages = response.data.pagination.totalPages
      }
      const items = []
      for (const application of applications) {
        for (let page = 1, pages = 1; page <= pages; page++) {
          const response = await planList(
            { applicationId: application.id, provisioningType: 'K2', page, pageSize: 100 },
            undefined,
            signal
          )
          if (!response.data) throw new Error('Missing plan page')
          items.push(...response.data.items.filter((item) => item.provisioningType === 'K2'))
          pages = response.data.pagination.totalPages
        }
      }
      return items
    }
  })
}
