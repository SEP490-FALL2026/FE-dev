import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  accessRequestDecisionAnalysisGet,
  getAccessRequestDecisionAnalysisGetQueryKey
} from '~/shared/api/generated/operations/ai-assist/access-request-decision-analysis-get'
import {
  requestTicketDecisionAnalysisGet,
  getRequestTicketDecisionAnalysisGetQueryKey
} from '~/shared/api/generated/operations/ai-assist/request-ticket-decision-analysis-get'
import { useAccessRequestDecisionAnalysisFeedback } from '~/shared/api/generated/operations/ai-assist/access-request-decision-analysis-feedback'
import { DecisionAnalysisFeedbackBodyDtoVerdict as FEEDBACK_VERDICT } from '~/shared/api/generated/model/ai-assist/decisionAnalysisFeedbackBodyDtoVerdict'
import type { DecisionAnalysisFeedbackBodyDtoFindingCode } from '~/shared/api/generated/model/ai-assist/decisionAnalysisFeedbackBodyDtoFindingCode'
import { DecisionAnalysisResponseDtoDataAnalysisModelStatus as MODEL_STATUS } from '~/shared/api/generated/model/ai-assist/decisionAnalysisResponseDtoDataAnalysisModelStatus'
import { DecisionAnalysisResponseDtoDataAnalysisPolicyChecksItemResult as POLICY_CHECK } from '~/shared/api/generated/model/ai-assist/decisionAnalysisResponseDtoDataAnalysisPolicyChecksItemResult'
import { ApprovalsButton, ApprovalsSelect, approvalsInputClass } from '../../shared/components/approvals-ui'
import { ApprovalsQueryState } from '../../shared/components/approvals-query-state'

export function SpendDecisionAnalysis({
  id,
  employeeId,
  ticket = false,
  names = {},
  onAnalysisIdChange
}: {
  id: string
  employeeId?: string
  ticket?: boolean
  names?: Record<string, string>
  onAnalysisIdChange?: (analysisId: string | null) => void
}) {
  const { t: translate } = useTranslation('approvalsSpend')
  const [open, setOpen] = useState(false)
  const [verdict, setVerdict] = useState<'USEFUL' | 'WRONG' | null>(null)
  const [selectedTarget, setSelectedTarget] = useState('')
  const [feedbackNote, setFeedbackNote] = useState('')
  const [feedbackSent, setFeedbackSent] = useState(false)
  const [prevKey, setPrevKey] = useState(`${id}:${employeeId ?? ''}`)
  const currentKey = `${id}:${employeeId ?? ''}`
  if (prevKey !== currentKey) {
    setPrevKey(currentKey)
    setVerdict(null)
    setSelectedTarget('')
    setFeedbackNote('')
    setFeedbackSent(false)
  }
  const started = useRef(0)
  const onAnalysisIdChangeRef = useRef(onAnalysisIdChange)
  useEffect(() => {
    onAnalysisIdChangeRef.current = onAnalysisIdChange
  }, [onAnalysisIdChange])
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
      if (state.state.error || state.state.data?.data?.analysis.modelStatus !== MODEL_STATUS.PENDING) return false
      const elapsed = Date.now() - started.current
      return elapsed > 15 * 60_000 ? false : elapsed < 120_000 ? 3000 : 15000
    }
  })
  const feedbackMutation = useAccessRequestDecisionAnalysisFeedback({
    mutation: {
      onSuccess: () => {
        setFeedbackSent(true)
        toast.success(translate('decisionAnalysis.feedbackSaved'), { id: 'approvals-analysis-feedback' })
      },
      onError: () => {
        toast.error(translate('decisionAnalysis.feedbackError'), { id: 'approvals-analysis-feedback' })
      }
    }
  })
  const analysis = !query.isError ? query.data?.data?.analysis : undefined
  const analysisId = analysis?.analysisId ?? null

  useEffect(() => {
    onAnalysisIdChangeRef.current?.(analysisId)
  }, [analysisId])

  const pairs = analysis && 'pairs' in analysis && Array.isArray(analysis.pairs) ? analysis.pairs : []
  const feedbackTargets: Array<{ value: string; kind: 'finding' | 'fact'; code: string; label: string }> = analysis
    ? [
        ...analysis.findings.map((finding) => ({
          value: `finding:${finding.code}`,
          kind: 'finding' as const,
          code: finding.code,
          label: finding.sentence
        })),
        ...analysis.facts.map((fact) => ({
          value: `fact:${fact.code}`,
          kind: 'fact' as const,
          code: fact.code,
          label: fact.label
        }))
      ]
    : []
  const activeTarget = feedbackTargets.find((target) => target.value === selectedTarget) ?? feedbackTargets[0] ?? null

  return (
    <section className='space-y-3 rounded-lg bg-surface-subtle p-4' aria-label={translate('decisionAnalysis.result')}>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h3 className='text-sm font-semibold'>{translate('decisionAnalysis.result')}</h3>
        <ApprovalsButton
          aria-expanded={open}
          onClick={() => {
            if (!open) started.current = Date.now()
            setOpen(!open)
          }}
        >
          {translate(open ? 'decisionAnalysis.hide' : 'decisionAnalysis.run')}
        </ApprovalsButton>
      </div>
      {open && (
        <ApprovalsQueryState query={query}>
          {analysis ? (
            <div className='space-y-4 border-t border-border/70 pt-4 text-sm'>
              <div>
                <p className='text-xs text-muted-foreground'>{translate('decisionAnalysis.level')}</p>
                <p className='mt-1 font-semibold'>
                  {translate(`decisionAnalysis.levels.${analysis.level}`, {
                    defaultValue: translate('decisionAnalysis.unknown')
                  })}
                  {analysis.provisional && (
                    <span className='ml-2 text-xs font-normal text-muted-foreground'>
                      ({translate('decisionAnalysis.provisional')})
                    </span>
                  )}
                </p>
              </div>
              {analysis.simulated && (
                <p className='text-xs font-medium text-warning-ink'>{translate('decisionAnalysis.simulated')}</p>
              )}
              {analysis.modelStatus !== MODEL_STATUS.DONE && (
                <p className='text-xs text-muted-foreground'>
                  {translate(`decisionAnalysis.model.${analysis.modelStatus}`, {
                    defaultValue: translate('decisionAnalysis.unknown')
                  })}
                </p>
              )}
              {analysis.policyChecks
                .filter((check) => check.result === POLICY_CHECK.FAIL)
                .map((check, index) => (
                  <p key={`${check.questionCode}-${index}`} className='text-sm font-medium text-warning-ink'>
                    {'requestId' in check && typeof check.requestId === 'string' && names[check.requestId] && (
                      <span className='mr-2'>{names[check.requestId]}:</span>
                    )}
                    {translate('decisionAnalysis.policyFailed', { question: check.questionCode })}
                  </p>
                ))}
              <div>
                <p className='text-xs font-semibold text-muted-foreground'>{translate('decisionAnalysis.findings')}</p>
                {analysis.findings.length ? (
                  <ul className='mt-2 divide-y divide-border/60'>
                    {analysis.findings.map((finding, index) => (
                      <li key={`${finding.code}-${index}`} className='py-2 leading-relaxed [overflow-wrap:anywhere]'>
                        {'requestId' in finding && typeof finding.requestId === 'string' && (
                          <span className='mr-2 font-semibold'>
                            {names[finding.requestId] ?? translate('decisionAnalysis.unknownSoftware')}:
                          </span>
                        )}
                        {finding.sentence}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className='mt-2 text-muted-foreground'>{translate('decisionAnalysis.noFindings')}</p>
                )}
              </div>
              {ticket && pairs.length > 0 && (
                <details open>
                  <summary className='cursor-pointer font-medium'>{translate('decisionAnalysis.pairsTitle')}</summary>
                  <ul className='mt-2 space-y-2 pl-1'>
                    {pairs.map((pair, index) => (
                      <li
                        key={`${pair.requestIdA}-${pair.requestIdB}-${index}`}
                        className='rounded-md border border-border/60 bg-surface p-3 text-xs'
                      >
                        <p className='font-semibold'>
                          {names[pair.requestIdA] ?? pair.requestIdA} ↔ {names[pair.requestIdB] ?? pair.requestIdB} ·{' '}
                          {pair.relation}
                        </p>
                        {pair.quoteA && <p className='mt-1 text-muted-foreground'>{pair.quoteA}</p>}
                        {pair.quoteB && <p className='mt-1 text-muted-foreground'>{pair.quoteB}</p>}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {analysis.facts.length > 0 && (
                <details>
                  <summary className='cursor-pointer font-medium'>{translate('decisionAnalysis.facts')}</summary>
                  <ul className='mt-2 list-disc space-y-1 pl-5'>
                    {analysis.facts.map((fact, index) => (
                      <li key={index}>
                        {'requestId' in fact && typeof fact.requestId === 'string' && (
                          <span className='mr-2 font-semibold'>
                            {names[fact.requestId] ?? translate('decisionAnalysis.unknownSoftware')}:
                          </span>
                        )}
                        {fact.label}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {analysis.questions.length > 0 && (
                <details>
                  <summary className='cursor-pointer font-medium'>{translate('decisionAnalysis.questions')}</summary>
                  <ul className='mt-2 list-disc space-y-1 pl-5'>
                    {analysis.questions.map((question, index) => (
                      <li key={index}>
                        {'requestId' in question && typeof question.requestId === 'string' && (
                          <span className='mr-2 font-semibold'>
                            {names[question.requestId] ?? translate('decisionAnalysis.unknownSoftware')}:
                          </span>
                        )}
                        {question.text}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {!ticket && activeTarget && (
                <div className='space-y-2 border-t border-border/60 pt-3'>
                  <p className='text-xs font-semibold text-muted-foreground'>
                    {translate('decisionAnalysis.feedbackTitle')}
                  </p>
                  {feedbackSent ? (
                    <p role='status' className='text-xs text-muted-foreground'>
                      {translate('decisionAnalysis.feedbackSaved')}
                    </p>
                  ) : (
                    <div className='space-y-2'>
                      {feedbackTargets.length > 1 && (
                        <ApprovalsSelect
                          label={translate('decisionAnalysis.feedbackTarget')}
                          value={activeTarget.value}
                          options={feedbackTargets.map((target) => ({ value: target.value, label: target.label }))}
                          onChange={setSelectedTarget}
                        />
                      )}
                      <div className='flex flex-wrap gap-2'>
                        <ApprovalsButton
                          variant={verdict === FEEDBACK_VERDICT.USEFUL ? 'primary' : 'secondary'}
                          disabled={feedbackMutation.isPending}
                          onClick={() => setVerdict(FEEDBACK_VERDICT.USEFUL)}
                        >
                          {translate('decisionAnalysis.feedbackUseful')}
                        </ApprovalsButton>
                        <ApprovalsButton
                          variant={verdict === FEEDBACK_VERDICT.WRONG ? 'danger' : 'secondary'}
                          disabled={feedbackMutation.isPending}
                          onClick={() => setVerdict(FEEDBACK_VERDICT.WRONG)}
                        >
                          {translate('decisionAnalysis.feedbackWrong')}
                        </ApprovalsButton>
                      </div>
                      {verdict && (
                        <div className='space-y-2'>
                          <label className='block space-y-1 text-xs'>
                            <span>{translate('decisionAnalysis.feedbackNote')}</span>
                            <textarea
                              rows={2}
                              maxLength={500}
                              className={approvalsInputClass}
                              disabled={feedbackMutation.isPending}
                              placeholder={translate('decisionAnalysis.feedbackNotePlaceholder')}
                              value={feedbackNote}
                              onChange={(event) => setFeedbackNote(event.target.value)}
                            />
                          </label>
                          <ApprovalsButton
                            variant='primary'
                            pending={feedbackMutation.isPending}
                            disabled={feedbackMutation.isPending}
                            onClick={() =>
                              feedbackMutation.mutate({
                                id,
                                params,
                                data: {
                                  verdict,
                                  ...(activeTarget.kind === 'finding'
                                    ? { findingCode: activeTarget.code as DecisionAnalysisFeedbackBodyDtoFindingCode }
                                    : { factCode: activeTarget.code }),
                                  ...(feedbackNote.trim() ? { note: feedbackNote.trim() } : {})
                                }
                              })
                            }
                          >
                            {translate('decisionAnalysis.feedbackSubmit')}
                          </ApprovalsButton>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className='text-sm text-muted-foreground'>{translate('decisionAnalysis.empty')}</p>
          )}
        </ApprovalsQueryState>
      )}
    </section>
  )
}
