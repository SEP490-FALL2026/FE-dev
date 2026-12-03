import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDecisionAnalysisList } from '~/shared/api/generated/operations/ai-assist/decision-analysis-list'
import { Dialog } from '../../../dashboard-ui'
import { ManagerButton } from '../../shared/components/manager-api-ui'
import { REQUEST_TYPE } from '../enums/need-decision'
import { ANALYSIS_STEP_KIND } from '../enums/decision-analysis'
import type { NeedQueueResponseDtoDataItemsItem } from '~/shared/api/generated/model/need-decisions/needQueueResponseDtoDataItemsItem'
import { ManagerDecisionAnalysis } from './manager-decision-analysis'

export function ManagerAnalysisQueue({
  requests,
  onAnalysisId
}: {
  requests: NeedQueueResponseDtoDataItemsItem[]
  onAnalysisId?: (stepId: string, analysisId: string | null) => void
}) {
  const { t: translate } = useTranslation('manager')
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [level, setLevel] = useState('')
  const query = useDecisionAnalysisList(
    { page, pageSize: 20, ...(level ? { level } : {}) },
    { query: { enabled: open, staleTime: 0, refetchOnMount: 'always' } }
  )
  const data = query.data?.data
  return (
    <section className='space-y-4 border-b border-border/50 pb-4' aria-label={translate('analysis.queue')}>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h3 className='text-sm font-semibold'>{translate('analysis.queue')}</h3>
          <p className='mt-1 text-sm text-muted-foreground'>{translate('analysis.manualHint')}</p>
        </div>
        <ManagerButton
          aria-expanded={open}
          onClick={() => {
            setPage(1)
            setOpen(true)
          }}
        >
          {translate('analysis.showQueue')}
        </ManagerButton>
      </div>
      {open && (
        <Dialog
          title={translate('analysis.queue')}
          hint={translate('analysis.pageOnly')}
          onClose={() => setOpen(false)}
          size='lg'
        >
          <label className='block text-sm'>
            {translate('analysis.level')}
            <select
              className='ml-2 rounded border border-border p-2'
              value={level}
              onChange={(event) => {
                setLevel(event.target.value)
                setPage(1)
              }}
            >
              <option value=''>{translate('analysis.allLevels')}</option>
              {(['NO_ISSUE_FOUND', 'CONSIDER', 'ASK_MORE'] as const).map((value) => (
                <option key={value} value={value}>
                  {translate(`analysis.levels.${value}`)}
                </option>
              ))}
            </select>
          </label>
          {data?.truncated && <p role='status'>{translate('analysis.truncated')}</p>}
          {query.isError && <p role='alert'>{translate('analysis.listError')}</p>}
          {query.isLoading && <p role='status'>{translate('analysis.loading')}</p>}
          {requests.length === 0 ? (
            <p className='text-sm text-muted-foreground'>{translate('analysis.noRequests')}</p>
          ) : (
            <ul className='mt-3 divide-y divide-border/60'>
              {requests.map((request) => (
                <li key={request.stepId} className='space-y-3 py-5'>
                  <div className='flex flex-wrap items-start justify-between gap-3'>
                    <div className='min-w-0'>
                      <p className='font-semibold [overflow-wrap:anywhere]'>
                        {request.plan?.applicationName ?? request.softwareName ?? translate('analysis.requestFallback')}
                      </p>
                      <p className='mt-1 text-sm text-muted-foreground'>{request.requester.fullName}</p>
                    </div>
                  </div>
                  {data?.items
                    .filter(
                      (item) =>
                        item.requestId === request.requestId &&
                        item.stepKind === ANALYSIS_STEP_KIND.NEED &&
                        (request.type === REQUEST_TYPE.GROUP_GRANT ? !!item.employeeId : !item.employeeId)
                    )
                    .map((item) => (
                      <div key={`${item.requestId}:${item.employeeId ?? ''}`} className='space-y-2 text-sm'>
                        {item.employeeId && <p>{translate('analysis.personId', { id: item.employeeId })}</p>}
                        <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
                          <span className='rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-ink'>
                            {item.levelLabel ?? translate(`analysis.levels.${item.level}`)}
                          </span>
                          {item.provisional && (
                            <span className='text-xs text-muted-foreground'>{translate('analysis.provisional')}</span>
                          )}
                        </div>
                        {item.mainFinding && (
                          <p className='leading-relaxed text-muted-foreground'>{item.mainFinding.label}</p>
                        )}
                        <ManagerDecisionAnalysis
                          id={request.requestId}
                          employeeId={item.employeeId ?? undefined}
                          inQueue
                          onAnalysisId={
                            item.employeeId || request.ticketRef
                              ? undefined
                              : (analysisId) => onAnalysisId?.(request.stepId, analysisId)
                          }
                        />
                      </div>
                    ))}
                  {data &&
                    !data.items.some(
                      (item) => item.requestId === request.requestId && item.stepKind === ANALYSIS_STEP_KIND.NEED
                    ) && <p className='text-sm text-muted-foreground'>{translate('analysis.noAssessment')}</p>}
                </li>
              ))}
            </ul>
          )}
          {data && (
            <div className='flex items-center justify-between gap-2'>
              <ManagerButton disabled={page <= 1} onClick={() => setPage(page - 1)}>
                {translate('analysis.previous')}
              </ManagerButton>
              <span>{translate('analysis.page', { page, total: data.pagination.totalPages })}</span>
              <ManagerButton disabled={page >= data.pagination.totalPages} onClick={() => setPage(page + 1)}>
                {translate('analysis.next')}
              </ManagerButton>
            </div>
          )}
        </Dialog>
      )}
    </section>
  )
}
