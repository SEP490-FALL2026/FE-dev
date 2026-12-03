import { ANALYSIS_MODEL_STATUS } from '../enums/decision-analysis'
import { useEffect, useState } from 'react'
import { ChevronDown, Lightbulb, Sparkles } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getDecisionAnalysisListQueryKey } from '~/shared/api/generated/operations/ai-assist/decision-analysis-list'
import { getNeedDecisionListQueryKey } from '~/shared/api/generated/operations/need-decisions/need-decision-list'
import { useTranslation } from 'react-i18next'
import {
  accessRequestDecisionAnalysisGet,
  getAccessRequestDecisionAnalysisGetQueryKey
} from '~/shared/api/generated/operations/ai-assist/access-request-decision-analysis-get'
import {
  requestTicketDecisionAnalysisGet,
  getRequestTicketDecisionAnalysisGetQueryKey
} from '~/shared/api/generated/operations/ai-assist/request-ticket-decision-analysis-get'
import { ManagerButton, ManagerQueryState } from '../../shared/components/manager-api-ui'
import { formatDateTime } from '~/shared/lib/format-date-time'
import { AnalysisFeedback } from './manager-analysis-feedback'
import { ManagerAnalysisPairs } from './manager-analysis-pairs'
import { ManagerAnalysisTimeout } from './manager-analysis-timeout'
import { analysisItemIds } from './manager-analysis-item-labels'
import { getManagerError } from '../../shared/hooks/manager-errors'
type DecisionAnalysisProps = {
  id: string
  employeeId?: string
  ticket?: boolean
  inQueue?: boolean
  requestLabels?: Record<string, string | null | undefined>
  onAnalysisId?: (id: string | null) => void
}

/** Changing the reviewed identity starts a fresh card and polling lifecycle. */
export function ManagerDecisionAnalysis(props: DecisionAnalysisProps) {
  const { i18n } = useTranslation('manager')
  const identity = JSON.stringify([props.ticket ?? false, props.id, props.employeeId, i18n.resolvedLanguage])
  return <DecisionAnalysisCard key={identity} {...props} />
}

/** Optional assistance never gates the core policy checklist or decision. */
function DecisionAnalysisCard({
  id,
  employeeId,
  ticket = false,
  inQueue = false,
  requestLabels,
  onAnalysisId
}: DecisionAnalysisProps) {
  const { t: translate, i18n } = useTranslation('manager')
  const [open, setOpen] = useState(!inQueue)
  const [timedOut, setTimedOut] = useState(false)
  const [revoked, setRevoked] = useState(false)
  const [startedAt, setStartedAt] = useState(Date.now)
  const client = useQueryClient()
  const params = employeeId ? { employeeId } : undefined
  const queryKey = [
    ...(ticket
      ? getRequestTicketDecisionAnalysisGetQueryKey(id)
      : getAccessRequestDecisionAnalysisGetQueryKey(id, params)),
    i18n.resolvedLanguage
  ]
  const query = useQuery<
    | Awaited<ReturnType<typeof accessRequestDecisionAnalysisGet>>
    | Awaited<ReturnType<typeof requestTicketDecisionAnalysisGet>>
  >({
    queryKey,
    enabled: open && !revoked,
    staleTime: 0,
    retry: false,
    queryFn: ({ signal }) =>
      ticket
        ? requestTicketDecisionAnalysisGet(id, undefined, signal)
        : accessRequestDecisionAnalysisGet(id, params, undefined, signal),
    refetchInterval: (state) => {
      if (state.state.error || state.state.data?.data?.analysis.modelStatus !== ANALYSIS_MODEL_STATUS.PENDING)
        return false
      const elapsed = Date.now() - startedAt
      return elapsed > 15 * 60_000 ? false : elapsed < 120_000 ? 3000 : 15000
    }
  })
  const forbidden = revoked || (query.isError && getManagerError(query.error).key === 'forbidden')
  const analysis = !query.isError && !forbidden ? query.data?.data?.analysis : undefined
  const itemIds = analysis && 'pairs' in analysis ? analysisItemIds(analysis) : []
  const itemLabel = (requestId: string) =>
    requestLabels?.[requestId] ?? translate('analysis.item', { id: itemIds.indexOf(requestId) + 1 })
  useEffect(() => {
    onAnalysisId?.(analysis?.analysisId ?? null)
  }, [analysis, onAnalysisId])
  useEffect(() => {
    if (!forbidden) return
    void client.invalidateQueries({ queryKey: getNeedDecisionListQueryKey() })
    void client.invalidateQueries({ queryKey: getDecisionAnalysisListQueryKey() })
  }, [client, forbidden])
  useEffect(() => {
    if (!open || analysis?.modelStatus !== ANALYSIS_MODEL_STATUS.PENDING) return
    const timer = window.setTimeout(() => setTimedOut(true), Math.max(0, 15 * 60_000 - (Date.now() - startedAt)))
    return () => window.clearTimeout(timer)
  }, [open, analysis?.modelStatus, startedAt])
  useEffect(() => {
    if (open && analysis?.modelStatus === ANALYSIS_MODEL_STATUS.DONE)
      void client.invalidateQueries({ queryKey: getDecisionAnalysisListQueryKey() })
  }, [open, analysis?.analysisId, analysis?.modelStatus, client])
  const handleInvalidFeedback = (reason: 'forbidden' | 'missing') => {
    onAnalysisId?.(null)
    if (reason === 'forbidden') {
      setRevoked(true)
      void client.cancelQueries({ queryKey, exact: true })
    } else void query.refetch()
  }
  return (
    <section
      className={inQueue ? 'space-y-3 border-t border-border/60 pt-3' : 'space-y-3 border-y border-border/50 py-4'}
      aria-label={translate(inQueue ? 'analysis.result' : 'analysis.title')}
    >
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          {!inQueue && <h3 className='text-sm font-semibold'>{translate('analysis.title')}</h3>}
          {!inQueue && (
            <p className='mt-1 text-sm text-muted-foreground'>
              {translate(inQueue ? 'analysis.resultHint' : 'analysis.hint')}
            </p>
          )}
        </div>
        <ManagerButton
          aria-expanded={open}
          onClick={() => {
            if (open && (client.getQueryCache().find({ queryKey, exact: true })?.getObserversCount() ?? 0) <= 1)
              void client.cancelQueries({ queryKey, exact: true })
            if (!open) {
              setStartedAt(Date.now())
              setTimedOut(false)
            }
            setOpen(!open)
          }}
        >
          {translate(open ? 'analysis.hide' : inQueue ? 'analysis.run' : 'analysis.open')}
        </ManagerButton>
      </div>
      {open && (
        <>
          {forbidden ? (
            <p role='alert'>{translate('errors.forbidden')}</p>
          ) : (
            <ManagerQueryState query={query} empty={query.isSuccess && !analysis} />
          )}
          {timedOut && analysis?.modelStatus === ANALYSIS_MODEL_STATUS.PENDING && (
            <ManagerAnalysisTimeout
              onReload={() => {
                setStartedAt(Date.now())
                setTimedOut(false)
                void query.refetch()
              }}
            />
          )}
          {analysis && (
            <div className='space-y-5 text-sm'>
              <div className='flex flex-wrap items-center gap-2'>
                {!inQueue && (
                  <span className='rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-ink'>
                    {analysis.levelLabel ??
                      translate(`analysis.levels.${analysis.level}`, { defaultValue: translate('unknownStatus') })}
                  </span>
                )}
                {analysis.provisional && (
                  <span className='rounded-full bg-surface-subtle px-3 py-1 text-xs text-muted-foreground'>
                    {translate('analysis.provisional')}
                  </span>
                )}
                {analysis.simulated && (
                  <span className='rounded-full bg-surface-subtle px-3 py-1 text-xs font-medium text-warning-ink'>
                    {translate('analysis.simulated')}
                  </span>
                )}
              </div>
              {analysis.modelStatus !== ANALYSIS_MODEL_STATUS.DONE && (
                <p className='text-muted-foreground'>
                  {translate(`analysis.model.${analysis.modelStatus}`, { defaultValue: translate('unknownStatus') })}
                </p>
              )}
              <div>
                <h4 className='flex items-center gap-2 text-sm font-semibold text-foreground'>
                  <Sparkles aria-hidden='true' strokeWidth={1.5} className='size-4 text-primary-ink' />
                  {translate('analysis.keyPoints')}
                </h4>
                {analysis.findings.length === 0 && (
                  <p className='mt-2 text-muted-foreground'>{translate('analysis.noFindings')}</p>
                )}
                <ul className='mt-2 divide-y divide-border/60'>
                  {analysis.findings.map((finding, index) => (
                    <li
                      key={`${'requestId' in finding ? finding.requestId : id}:${finding.code}:${index}`}
                      className='flex items-start gap-3 py-3'
                    >
                      <span aria-hidden='true' className='mt-2 size-1.5 shrink-0 rounded-full bg-primary' />
                      <div className='min-w-0 flex-1 space-y-2'>
                        {'requestId' in finding && (
                          <p className='text-xs text-muted-foreground'>{itemLabel(finding.requestId)}</p>
                        )}
                        <p className='font-medium leading-relaxed [overflow-wrap:anywhere]'>{finding.sentence}</p>
                        {finding.aiReading?.quote && (
                          <blockquote className='text-muted-foreground'>“{finding.aiReading.quote}”</blockquote>
                        )}
                        {finding.aiReading?.quoteB && (
                          <blockquote className='text-muted-foreground'>“{finding.aiReading.quoteB}”</blockquote>
                        )}
                        <AnalysisFeedback
                          key={`${id}:${employeeId}:${analysis.analysisId}:${finding.code}`}
                          analysisId={analysis.analysisId}
                          onInvalid={handleInvalidFeedback}
                          requestId={'requestId' in finding ? finding.requestId : id}
                          employeeId={employeeId}
                          target={{ findingCode: finding.code }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              {analysis.questions.length > 0 && (
                <div className='rounded-lg bg-primary-soft/40 p-4'>
                  <h4 className='flex items-center gap-2 font-semibold'>
                    <Lightbulb aria-hidden='true' strokeWidth={1.5} className='size-4 text-primary-ink' />
                    {translate('analysis.questions')}
                  </h4>
                  <ul className='mt-2 space-y-1.5 pl-6 text-muted-foreground'>
                    {analysis.questions.map((question, index) => (
                      <li key={`${'requestId' in question ? question.requestId : id}:${index}`}>
                        {'requestId' in question && <span>{itemLabel(question.requestId)}: </span>}
                        {question.text}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {'pairs' in analysis && <ManagerAnalysisPairs pairs={analysis.pairs} itemLabel={itemLabel} />}
              {
                <details className='group border-t border-border/60 pt-3'>
                  <summary className='flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-medium text-primary-ink [&::-webkit-details-marker]:hidden'>
                    {translate('analysis.evidenceDetails')}
                    <ChevronDown aria-hidden='true' strokeWidth={1.5} className='size-4 group-open:rotate-180' />
                  </summary>
                  <div className='space-y-3 pb-2'>
                    {analysis.sourcesChecked && (
                      <p className='text-xs text-muted-foreground'>
                        {translate('analysis.sources', analysis.sourcesChecked)}
                      </p>
                    )}
                    {analysis.policyPassed.total > 0 && (
                      <p className='text-xs text-muted-foreground'>
                        {translate('analysis.passed', analysis.policyPassed)}
                      </p>
                    )}
                    {analysis.policyChecks.map((check, index) => (
                      <p key={index}>
                        {'requestId' in check && <span>{itemLabel(check.requestId)}: </span>}
                        {check.questionCode}:{' '}
                        {translate(`analysis.check.${check.result}`, { defaultValue: translate('unknownStatus') })}
                      </p>
                    ))}
                    {analysis.facts.length > 0 && <p className='font-medium'>{translate('analysis.facts')}</p>}
                    <ul className='list-disc space-y-1 pl-5'>
                      {analysis.facts.map((fact, index) => (
                        <li key={index} className='space-y-2'>
                          {'requestId' in fact && <span>{itemLabel(fact.requestId)}: </span>}
                          <span className='[overflow-wrap:anywhere]'>{fact.label}</span>
                          <p className='text-xs text-muted-foreground'>
                            {translate('analysis.factSource', {
                              source: fact.sourceKind,
                              time: formatDateTime(fact.computedAt, i18n.resolvedLanguage) ?? translate('notReported')
                            })}
                          </p>
                          <AnalysisFeedback
                            key={`${id}:${employeeId}:${analysis.analysisId}:${fact.code}`}
                            analysisId={analysis.analysisId}
                            onInvalid={handleInvalidFeedback}
                            requestId={'requestId' in fact ? fact.requestId : id}
                            employeeId={employeeId}
                            target={{ factCode: fact.code }}
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              }
            </div>
          )}
        </>
      )}
    </section>
  )
}
