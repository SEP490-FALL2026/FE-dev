import type { QueryClient } from '@tanstack/react-query'
import { useQuery } from '@tanstack/react-query'
import {
  needDecisionList,
  getNeedDecisionListQueryKey
} from '~/shared/api/generated/operations/need-decisions/need-decision-list'
import {
  spendApprovalList,
  getSpendApprovalListQueryKey
} from '~/shared/api/generated/operations/spend-approvals/spend-approval-list'
import { getRequestTicketGetQueryKey } from '~/shared/api/generated/operations/request-tickets/request-ticket-get'
import { getAccessRequestGetQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { getMeAccessRequestListQueryKey } from '~/shared/api/generated/operations/me/me-access-request-list'
import { getSpendQueueListQueryKey } from '~/shared/api/generated/operations/spend-submission/spend-queue-list'
import { getEmployeeDashboardGetQueryKey } from '~/shared/api/generated/operations/dashboards/employee-dashboard-get'
import { getManagerDashboardGetQueryKey } from '~/shared/api/generated/operations/dashboards/manager-dashboard-get'
import { getAccessRequestListQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-list'
import { getDepartmentAccessRequestListQueryKey } from '~/shared/api/generated/operations/access-requests/department-access-request-list'
import { invalidateRequestMutation } from '../request-query-invalidation'

export type TicketDecisionKind = 'need' | 'spend'

export function useTicketQueue(ticketId: string, kind?: TicketDecisionKind) {
  return useQuery({
    queryKey: ['request-ticket-queue', ticketId, kind],
    enabled: !!kind,
    retry: false,
    queryFn: async ({ signal }) => {
      const ids: string[] = []
      let page = 1
      let pages = 1
      while (page <= pages) {
        if (kind === 'need') {
          const result = await needDecisionList({ page, pageSize: 100 }, undefined, signal)
          if (!result.data) throw new Error('Missing need queue page')
          ids.push(
            ...result.data.items
              .filter(
                (item) => item.ticketRef?.id === ticketId && item.stepKind === 'NEED' && item.deciderRole === 'MANAGER'
              )
              .map((item) => item.requestId)
          )
          pages = result.data.pagination.totalPages
        } else {
          const result = await spendApprovalList({ page, pageSize: 100 }, undefined, signal)
          if (!result.data) throw new Error('Missing spend queue page')
          ids.push(
            ...result.data.items
              .filter((item) => item.ticketRef?.id === ticketId && item.routing.mode === 'ONE_STEP')
              .map((item) => item.requestId)
          )
          pages = result.data.pagination.totalPages
        }
        page++
      }
      return ids
    }
  })
}

export async function refreshTicket(client: QueryClient, id: string, requestIds: string[], departmentId?: string) {
  await invalidateRequestMutation(client, [
    getRequestTicketGetQueryKey(id),
    getMeAccessRequestListQueryKey(),
    getNeedDecisionListQueryKey(),
    getSpendApprovalListQueryKey(),
    getSpendQueueListQueryKey(),
    getEmployeeDashboardGetQueryKey(),
    getManagerDashboardGetQueryKey(),
    getAccessRequestListQueryKey(),
    ...(departmentId ? [getDepartmentAccessRequestListQueryKey(departmentId)] : []),
    ['request-ticket-queue', id],
    ...requestIds.map((requestId) => getAccessRequestGetQueryKey(requestId))
  ])
}
