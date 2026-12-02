import { ANALYSIS_MODEL_STATUS } from '../enums/decision-analysis'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Lightbulb, MessageSquareText, Sparkles } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getDecisionAnalysisListQueryKey } from '~/shared/api/generated/operations/ai-assist/decision-analysis-list'
import { useTranslation } from 'react-i18next'
import {
  accessRequestDecisionAnalysisGet,
  getAccessRequestDecisionAnalysisGetQueryKey
} from '~/shared/api/generated/operations/ai-assist/access-request-decision-analysis-get'
import {
  requestTicketDecisionAnalysisGet,
  getRequestTicketDecisionAnalysisGetQueryKey
} from '~/shared/api/generated/operations/ai-assist/request-ticket-decision-analysis-get'
import { accessRequestDecisionAnalysisFeedback } from '~/shared/api/generated/operations/ai-assist/access-request-decision-analysis-feedback'
import { DecisionAnalysisFeedbackBodyDtoVerdict as VERDICT } from '~/shared/api/generated/model/ai-assist/decisionAnalysisFeedbackBodyDtoVerdict'
import type { DecisionAnalysisFeedbackBodyDto } from '~/shared/api/generated/model/ai-assist/decisionAnalysisFeedbackBodyDto'
import { useManagerAction } from '../../shared/hooks/use-manager-action'
import { ManagerButton, ManagerQueryState } from '../../shared/components/manager-api-ui'

/** Optional assistance never gates the core policy checklist or decision. */
export function ManagerDecisionAnalysis({
  id,
  employeeId,
  ticket = false,
  inQueue = false,
  onAnalysisId
}: {
  id: string
  employeeId?: string
  ticket?: boolean
  inQueue?: boolean
  onAnalysisId?: (id: string | null) => void
}) {
  const { t: translate } = useTranslation('manager')
  const [open, setOpen] = useState(false)
  const [timedOut, setTimedOut] = useState(false)
  const [pollCycle, setPollCycle] = useState(0)
  const started = useRef(0)
  const client = useQueryClient()
  const params = employeeId ? { employeeId } : undefined
  const query = useQuery<
    | Awaited<ReturnType<typeof accessRequestDecisionAnalysisGet>>
    | Awaited<ReturnType<typeof requestTicketDecisionAnalysisGet>>
  >({
    queryKey: ticket
      ? getRequestTicketDecisionAnalysisGetQueryKey(id)
      : getAccessRequestDecisionAnalysisGetQueryKey(id, params),
    enabled: open,
    staleTime: 0,
    retry: false,
    queryFn: ({ signal }) =>
      ticket
        ? requestTicketDecisionAnalysisGet(id, undefined, signal)
        : accessRequestDecisionAnalysisGet(id, params, undefined, signal),
    refetchInterval: (state) => {
      if (state.state.error || state.state.data?.data?.analysis.modelStatus !== ANALYSIS_MODEL_STATUS.PENDING)
        return false
      const elapsed = Date.now() - started.current
      return elapsed > 15 * 60_000 ? false : elapsed < 120_000 ? 3000 : 15000
    }
  })
  const analysis = !query.isError ? query.data?.data?.analysis : undefined
  useEffect(() => {
    if (open && analysis) onAnalysisId?.(analysis.analysisId)
  }, [open, analysis, onAnalysisId])
  useEffect(() => {
    if (open && query.isError) onAnalysisId?.(null)
  }, [open, query.isError, onAnalysisId])
  useEffect(() => {
    if (!open || analysis?.modelStatus !== ANALYSIS_MODEL_STATUS.PENDING) return
    const timer = window.setTimeout(() => setTimedOut(true), Math.max(0, 15 * 60_000 - (Date.now() - started.current)))
    return () => window.clearTimeout(timer)
  }, [open, analysis?.modelStatus, pollCycle])
  useEffect(() => {
    if (open && analysis?.modelStatus === ANALYSIS_MODEL_STATUS.DONE)
      void client.invalidateQueries({ queryKey: getDecisionAnalysisListQueryKey() })
  }, [open, analysis?.analysisId, analysis?.modelStatus, client])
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
            if (!open) {
              started.current = Date.now()
              setTimedOut(false)
              setPollCycle((cycle) => cycle + 1)
            }
            setOpen(!open)
          }}
        >
          {translate(open ? 'analysis.hide' : inQueue ? 'analysis.run' : 'analysis.open')}
        </ManagerButton>
      </div>
      {open && (
        <>
          <ManagerQueryState query={query} empty={query.isSuccess && !analysis} />
          {timedOut && analysis?.modelStatus === ANALYSIS_MODEL_STATUS.PENDING && (
            <div role='status'>
              {translate('analysis.timedOut')}{' '}
              <ManagerButton
                onClick={() => {
                  started.current = Date.now()
                  setTimedOut(false)
                  setPollCycle((cycle) => cycle + 1)
                  void query.refetch()
                }}
              >
                {translate('analysis.reload')}
              </ManagerButton>
            </div>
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
                  <Sparkles aria-hidden='true' className='size-4 text-primary-ink' />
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
                          <p className='text-xs text-muted-foreground'>
                            {translate('analysis.item', { id: finding.requestId })}
                          </p>
                        )}
                        <p className='font-medium leading-relaxed [overflow-wrap:anywhere]'>{finding.sentence}</p>
                        {finding.aiReading?.quote && (
                          <blockquote className='text-muted-foreground'>“{finding.aiReading.quote}”</blockquote>
                        )}
                        {finding.aiReading?.quoteB && (
                          <blockquote className='text-muted-foreground'>“{finding.aiReading.quoteB}”</blockquote>
                        )}
                        <AnalysisFeedback
                          key={`${analysis.analysisId}:${finding.code}`}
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
                    <Lightbulb aria-hidden='true' className='size-4 text-primary-ink' />
                    {translate('analysis.questions')}
                  </h4>
                  <ul className='mt-2 space-y-1.5 pl-6 text-muted-foreground'>
                    {analysis.questions.map((question, index) => (
                      <li key={`${'requestId' in question ? question.requestId : id}:${index}`}>
                        {'requestId' in question && (
                          <span>{translate('analysis.item', { id: question.requestId })}: </span>
                        )}
                        {question.text}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {
                <details className='group border-t border-border/60 pt-3'>
                  <summary className='flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-medium text-primary-ink [&::-webkit-details-marker]:hidden'>
                    {translate('analysis.evidenceDetails')}
                    <ChevronDown aria-hidden='true' className='size-4 transition-transform group-open:rotate-180' />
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
                        {'requestId' in check && <span>{translate('analysis.item', { id: check.requestId })}: </span>}
                        {check.questionCode}:{' '}
                        {translate(`analysis.check.${check.result}`, { defaultValue: translate('unknownStatus') })}
                      </p>
                    ))}
                    {analysis.facts.length > 0 && <p className='font-medium'>{translate('analysis.facts')}</p>}
                    <ul className='list-disc space-y-1 pl-5'>
                      {analysis.facts.map((fact, index) => (
                        <li key={index} className='space-y-2'>
                          {'requestId' in fact && <span>{translate('analysis.item', { id: fact.requestId })}: </span>}
                          <span className='[overflow-wrap:anywhere]'>{fact.label}</span>
                          <AnalysisFeedback
                            key={`${analysis.analysisId}:${fact.code}`}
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

function AnalysisFeedback({
  requestId,
  employeeId,
  target
}: {
  requestId: string
  employeeId?: string
  target: Pick<DecisionAnalysisFeedbackBodyDto, 'findingCode' | 'factCode'>
}) {
  const { t: translate } = useTranslation('manager')
  const [saved, setSaved] = useState(false)
  const [note, setNote] = useState('')
  const action = useManagerAction({
    mutationFn: (verdict: DecisionAnalysisFeedbackBodyDto['verdict']) =>
      accessRequestDecisionAnalysisFeedback(
        requestId,
        { ...target, verdict, ...(note.trim() ? { note: note.trim() } : {}) },
        employeeId ? { employeeId } : undefined
      ),
    invalidate: [],
    onSuccess: () => setSaved(true),
    successMessage: () => translate('analysis.feedbackSaved')
  })
  return (
    <details className='group/feedback'>
      <summary className='inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary-ink [&::-webkit-details-marker]:hidden'>
        <MessageSquareText aria-hidden='true' className='size-3.5' />
        {translate(saved ? 'analysis.feedbackSaved' : 'analysis.feedbackAction')}
      </summary>
      <div className='space-y-2 pb-2'>
        <label className='block space-y-1 text-xs text-muted-foreground'>
          <span>{translate('analysis.feedbackNote')}</span>
          <input
            className='block w-full max-w-sm rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground'
            value={note}
            maxLength={500}
            disabled={saved || action.blocked}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <div className='flex flex-wrap gap-2'>
          {Object.values(VERDICT).map((verdict) => (
            <ManagerButton key={verdict} disabled={saved || action.blocked} onClick={() => action.mutate(verdict)}>
              {translate(`analysis.feedback.${verdict}`)}
            </ManagerButton>
          ))}
        </div>
      </div>
    </details>
  )
}
