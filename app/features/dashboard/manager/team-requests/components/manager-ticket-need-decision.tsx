import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  getNeedDecisionListQueryKey,
  needDecisionList
} from '~/shared/api/generated/operations/need-decisions/need-decision-list'
import type { NeedQueueItem } from '../hooks/submit-manager-need-selection'
import { ManagerButton, ManagerQueryState } from '../../shared/components/manager-api-ui'
import { ManagerNeedSelectionDialog } from './manager-need-selection-dialog'
import { ManagerDecisionAnalysis } from './manager-decision-analysis'

export function ManagerTicketNeedDecision({
  id,
  employeeId,
  itemLabels
}: {
  id: string
  employeeId: string
  itemLabels?: Record<string, string>
}) {
  const { t: translate } = useTranslation('manager')
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string[] | null>(null)
  const [analysisId, setAnalysisId] = useState<string | null>(null)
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
  const rows = (query.data ?? []).filter((row) => selected === null || selected.includes(row.requestId))
  return (
    <section className='space-y-4'>
      <ManagerDecisionAnalysis
        id={id}
        ticket
        onAnalysisId={setAnalysisId}
        requestLabels={{
          ...Object.fromEntries(
            (query.data ?? []).map((row) => [row.requestId, row.plan?.applicationName ?? row.softwareName])
          ),
          ...itemLabels
        }}
      />
      <ManagerQueryState query={query} empty={query.isSuccess && !query.data.length} />
      {(query.data ?? []).map((row) => (
        <label key={row.requestId} className='flex min-h-11 items-center gap-2 text-sm'>
          <input
            type='checkbox'
            checked={rows.includes(row)}
            onChange={(event) =>
              setSelected(
                event.target.checked
                  ? [...rows.map((item) => item.requestId), row.requestId]
                  : rows.filter((item) => item.requestId !== row.requestId).map((item) => item.requestId)
              )
            }
          />
          {row.plan?.applicationName ?? row.softwareName ?? translate('analysis.requestFallback')}
        </label>
      ))}
      <ManagerButton primary disabled={!rows.length || query.isFetching || query.isError} onClick={() => setOpen(true)}>
        {translate('needSelection.open')}
      </ManagerButton>
      {open && query.data && (
        <ManagerNeedSelectionDialog
          rows={rows}
          employeeId={employeeId}
          ticketAnalysis={analysisId ? { ticketId: id, analysisId } : undefined}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  )
}
