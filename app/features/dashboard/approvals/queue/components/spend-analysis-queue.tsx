import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDecisionAnalysisList } from '~/shared/api/generated/operations/ai-assist/decision-analysis-list'
import { DecisionAnalysisListResponseDtoDataItemsItemLevel as ANALYSIS_LEVEL } from '~/shared/api/generated/model/ai-assist/decisionAnalysisListResponseDtoDataItemsItemLevel'
import { Dialog } from '../../../dashboard-ui'
import { ApprovalsButton, ApprovalsPagination, ApprovalsSelect } from '../../shared/components/approvals-ui'
import { ApprovalsQueryState } from '../../shared/components/approvals-query-state'
import { SpendDecisionAnalysis } from './spend-decision-analysis'

type LevelFilter = 'ALL' | (typeof ANALYSIS_LEVEL)[keyof typeof ANALYSIS_LEVEL]

export function SpendAnalysisQueue() {
  const { t: translate } = useTranslation('approvalsSpend')
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [level, setLevel] = useState<LevelFilter>('ALL')
  const query = useDecisionAnalysisList(
    { page, pageSize: 20, ...(level !== 'ALL' ? { level } : {}) },
    { query: { enabled: open, retry: false } }
  )
  const data = query.data?.data
  const rawItems = data?.items ?? []
  const seenTickets = new Set<string>()
  const items = rawItems.filter((item) => {
    if (!item.ticketRef) return true
    if (seenTickets.has(item.ticketRef)) return false
    seenTickets.add(item.ticketRef)
    return true
  })
  const levelOptions = [
    { value: 'ALL', label: translate('decisionAnalysis.allLevels') },
    { value: ANALYSIS_LEVEL.ASK_MORE, label: translate('decisionAnalysis.levels.ASK_MORE') },
    { value: ANALYSIS_LEVEL.CONSIDER, label: translate('decisionAnalysis.levels.CONSIDER') },
    { value: ANALYSIS_LEVEL.NO_ISSUE_FOUND, label: translate('decisionAnalysis.levels.NO_ISSUE_FOUND') }
  ]

  return (
    <section className='flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4'>
      <div>
        <h3 className='text-sm font-semibold'>{translate('decisionAnalysis.queue')}</h3>
        <p className='mt-1 text-sm text-muted-foreground'>{translate('decisionAnalysis.queueHint')}</p>
      </div>
      <ApprovalsButton aria-haspopup='dialog' aria-expanded={open} onClick={() => setOpen(true)}>
        {translate('decisionAnalysis.openQueue')}
      </ApprovalsButton>
      {open && (
        <Dialog
          title={translate('decisionAnalysis.queue')}
          hint={translate('decisionAnalysis.queueHint')}
          onClose={() => setOpen(false)}
          size='lg'
        >
          <div className='space-y-4'>
            <ApprovalsSelect
              label={translate('decisionAnalysis.filterLevel')}
              value={level}
              options={levelOptions}
              inlineOptions
              onChange={(next) => {
                setLevel(next as LevelFilter)
                setPage(1)
              }}
            />
            <ApprovalsQueryState query={query}>
              {data?.truncated && (
                <p role='status' className='rounded-md bg-warning/10 p-3 text-sm text-warning-ink'>
                  {translate('decisionAnalysis.truncatedWarning')}
                </p>
              )}
              {items.length ? (
                <ul className='divide-y divide-border/60'>
                  {items.map((item) => {
                    const key = item.ticketRef
                      ? `ticket:${item.ticketRef}`
                      : `${item.requestId}-${item.employeeId ?? ''}`
                    return (
                      <li key={key} className='space-y-3 py-4 first:pt-0'>
                        <div className='flex flex-wrap items-center justify-between gap-2'>
                          <p className='font-semibold [overflow-wrap:anywhere]'>
                            {item.levelLabel ??
                              translate(`decisionAnalysis.levels.${item.level}`, {
                                defaultValue: translate('decisionAnalysis.unknown')
                              })}
                            {item.provisional && (
                              <span className='ml-2 text-xs font-normal text-muted-foreground'>
                                ({translate('decisionAnalysis.provisional')})
                              </span>
                            )}
                          </p>
                        </div>
                        {item.mainFinding && <p className='text-sm text-muted-foreground'>{item.mainFinding.label}</p>}
                        <SpendDecisionAnalysis
                          id={item.ticketRef ?? item.requestId}
                          employeeId={item.employeeId ?? undefined}
                          ticket={Boolean(item.ticketRef)}
                        />
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className='text-sm text-muted-foreground'>{translate('decisionAnalysis.noRequests')}</p>
              )}
              <ApprovalsPagination pagination={data?.pagination} onPageChange={setPage} />
            </ApprovalsQueryState>
          </div>
        </Dialog>
      )}
    </section>
  )
}
