import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getDecisionAnalysisListQueryKey,
  useDecisionAnalysisList
} from '~/shared/api/generated/operations/ai-assist/decision-analysis-list'
import { Dialog } from '../../../dashboard-ui'
import { ManagerButton } from '../../shared/components/manager-api-ui'
import { ANALYSIS_STEP_KIND } from '../enums/decision-analysis'
import { DecisionAnalysisListResponseDtoDataItemsItemLevel as LEVEL } from '~/shared/api/generated/model/ai-assist/decisionAnalysisListResponseDtoDataItemsItemLevel'
import type { NeedQueueResponseDtoDataItemsItem } from '~/shared/api/generated/model/need-decisions/needQueueResponseDtoDataItemsItem'
import { ManagerDecisionAnalysis } from './manager-decision-analysis'

export function ManagerAnalysisQueue({
  requests,
  onAnalysisId,
  onOpenRequest,
  onOpenTicket
}: {
  requests: NeedQueueResponseDtoDataItemsItem[]
  onAnalysisId?: (stepId: string, analysisId: string | null) => void
  onOpenRequest?: (id: string) => void
  onOpenTicket?: (id: string) => void
}) {
  const { t: translate, i18n } = useTranslation('manager')
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [level, setLevel] = useState('')
  const params = { page, pageSize: 20, ...(level ? { level } : {}) }
  const query = useDecisionAnalysisList(params, {
    query: {
      enabled: open,
      staleTime: 0,
      refetchOnMount: 'always',
      queryKey: [...getDecisionAnalysisListQueryKey(params), i18n.resolvedLanguage]
    }
  })
  const data = query.data?.data
  const items = data?.items.filter((item) => item.stepKind === ANALYSIS_STEP_KIND.NEED) ?? []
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
              className='ml-2 min-h-11 max-w-full rounded-md border border-border p-2 text-base md:text-sm'
              value={level}
              onChange={(event) => {
                setLevel(event.target.value)
                setPage(1)
              }}
            >
              <option value=''>{translate('analysis.allLevels')}</option>
              {Object.values(LEVEL).map((value) => (
                <option key={value} value={value}>
                  {translate(`analysis.levels.${value}`)}
                </option>
              ))}
            </select>
          </label>
          {data?.truncated && <p role='status'>{translate('analysis.truncated')}</p>}
          {query.isError && (
            <div role='alert'>
              <p>{translate('analysis.listError')}</p>
              <ManagerButton onClick={() => void query.refetch()}>{translate('analysis.reload')}</ManagerButton>
            </div>
          )}
          {query.isLoading && <p role='status'>{translate('analysis.loading')}</p>}
          {!query.isLoading && !query.isError && data && items.length === 0 ? (
            <p className='text-sm text-muted-foreground'>{translate('analysis.noRequests')}</p>
          ) : (
            !query.isError &&
            data && (
              <ul className='mt-3 divide-y divide-border/60'>
                {items.map((item) => {
                  const request = requests.find((row) => row.requestId === item.requestId)
                  const openItem = item.ticketRef ? onOpenTicket : onOpenRequest
                  return (
                    <li key={`${item.requestId}:${item.employeeId ?? ''}`} className='space-y-3 py-5'>
                      <div className='flex flex-wrap items-start justify-between gap-3'>
                        <div className='min-w-0'>
                          <p className='font-semibold [overflow-wrap:anywhere]'>
                            {request?.plan?.applicationName ??
                              request?.softwareName ??
                              translate('analysis.requestFallback')}
                          </p>
                          {request && (
                            <p className='mt-1 text-sm text-muted-foreground'>{request.requester.fullName}</p>
                          )}
                        </div>
                      </div>
                      <div className='space-y-2 text-sm'>
                        {item.employeeId && request?.beneficiary?.employeeId === item.employeeId && (
                          <p>{request.beneficiary.fullName}</p>
                        )}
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
                        {item.policyPassed.total > 0 && <p>{translate('analysis.passed', item.policyPassed)}</p>}
                        <ManagerDecisionAnalysis
                          id={item.requestId}
                          employeeId={item.employeeId ?? undefined}
                          inQueue
                          onAnalysisId={
                            item.employeeId || item.ticketRef || !request
                              ? undefined
                              : (analysisId) => onAnalysisId?.(request.stepId, analysisId)
                          }
                        />
                        {openItem && (
                          <ManagerButton
                            onClick={() => {
                              setOpen(false)
                              openItem(item.ticketRef ?? item.requestId)
                            }}
                          >
                            {translate('analysis.openRequest')}
                          </ManagerButton>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )
          )}
          {data && data.pagination.totalPages > 1 && (
            <div className='flex items-center justify-between gap-2'>
              <ManagerButton disabled={query.isFetching || page <= 1} onClick={() => setPage(page - 1)}>
                {translate('analysis.previous')}
              </ManagerButton>
              <span>{translate('analysis.page', { page, total: data.pagination.totalPages })}</span>
              <ManagerButton
                disabled={query.isFetching || page >= data.pagination.totalPages}
                onClick={() => setPage(page + 1)}
              >
                {translate('analysis.next')}
              </ManagerButton>
            </div>
          )}
        </Dialog>
      )}
    </section>
  )
}
