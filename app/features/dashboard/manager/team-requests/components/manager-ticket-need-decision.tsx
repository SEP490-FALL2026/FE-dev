import { useQuery } from '@tanstack/react-query'
import {
  getNeedDecisionListQueryKey,
  needDecisionList
} from '~/shared/api/generated/operations/need-decisions/need-decision-list'
import type { NeedQueueItem } from '../hooks/submit-manager-need-selection'
import { ManagerQueryState } from '../../shared/components/manager-api-ui'
import { ManagerNeedSelectionDialog } from './manager-need-selection-dialog'

export function ManagerTicketNeedDecision({ id, employeeId }: { id: string; employeeId: string }) {
  const query = useQuery({
    queryKey: [...getNeedDecisionListQueryKey(), 'ticket', id],
    queryFn: async ({ signal }) => {
      const rows: NeedQueueItem[] = []
      for (let page = 1; ; page++) {
        const response = await needDecisionList({ page, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('Missing queue data')
        rows.push(...response.data.items.filter((item) => item.ticketRef?.id === id))
        if (page >= response.data.pagination.totalPages) return rows
      }
    }
  })
  return (
    <section className='space-y-4'>
      <ManagerQueryState query={query} empty={query.isSuccess && !query.data.length} />
      {query.isSuccess && (
        <ManagerNeedSelectionDialog rows={query.data} employeeId={employeeId} inline onClose={() => {}} />
      )}
    </section>
  )
}
