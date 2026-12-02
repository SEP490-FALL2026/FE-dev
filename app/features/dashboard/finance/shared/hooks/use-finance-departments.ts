import { useQuery } from '@tanstack/react-query'
import { costCenterList, getCostCenterListQueryKey } from '~/shared/api/generated/operations/cost-centers'
import { getSubscriptionListQueryKey, subscriptionList } from '~/shared/api/generated/operations/subscriptions'

export interface FinanceDepartment {
  id: string
  code: string
  name: string
}

export function useAllCostCenters(kind?: 'UNIT') {
  const baseParams = kind ? { kind, pageSize: 100 } : { pageSize: 100 }
  return useQuery({
    queryKey: [...getCostCenterListQueryKey(baseParams), 'all-pages'],
    queryFn: async ({ signal }) => {
      const items = []
      let page = 1
      let totalPages = 1
      while (page <= totalPages) {
        const response = await costCenterList({ ...baseParams, page }, undefined, signal)
        const data = response.data
        if (!data) break
        items.push(...data.items)
        totalPages = data.pagination.totalPages
        page += 1
      }
      return items
    }
  })
}

export function useAllSubscriptions() {
  return useQuery({
    queryKey: [...getSubscriptionListQueryKey({ pageSize: 100 }), 'all-pages'],
    queryFn: async ({ signal }) => {
      const items = []
      let page = 1
      let totalPages = 1
      while (page <= totalPages) {
        const response = await subscriptionList({ page, pageSize: 100 }, undefined, signal)
        const data = response.data
        if (!data) break
        items.push(...data.items)
        totalPages = data.pagination.totalPages
        page += 1
      }
      return items
    }
  })
}

/**
 * Departments Finance can pick from. Finance cannot read `/departments` (Super Admin and IT Admin only), so they come
 * from the department Cost Centers (kind UNIT), which carry the department they belong to.
 */
export function useFinanceDepartments() {
  const query = useAllCostCenters('UNIT')
  const departments: FinanceDepartment[] = []
  const seen = new Set<string>()
  for (const costCenter of query.data ?? []) {
    const department = costCenter.department
    if (!department || seen.has(department.id)) continue
    seen.add(department.id)
    departments.push({ id: department.id, code: department.code, name: department.name })
  }
  departments.sort((left, right) => left.name.localeCompare(right.name))
  return { departments, isPending: query.isPending, isError: query.isError }
}
