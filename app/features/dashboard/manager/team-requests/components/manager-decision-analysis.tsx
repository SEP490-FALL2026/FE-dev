import { ANALYSIS_MODEL_STATUS } from '../enums/decision-analysis'
import { ArrowRight, CheckCircle2, ListChecks } from 'lucide-react'
import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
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
import { useManagerAction } from '../../shared/hooks/use-manager-action'
import { ManagerButton, ManagerQueryState } from '../../shared/components/manager-api-ui'

/** Optional assistance never gates the core policy checklist or decision. */
export function ManagerDecisionAnalysis({
  id,
  employeeId,
  ticket = false,
  inQueue = false
}: {
  id: string
  employeeId?: string
  ticket?: boolean
  inQueue?: boolean
}) {
  const { t: translate } = useTranslation('manager')
  const [open, setOpen] = useState(false)
  const started = useRef(0)
  const params = employeeId ? { employeeId } : undefined
  const query = useQuery<
    | Awaited<ReturnType<typeof accessRequestDecisionAnalysisGet>>
    | Awaited<ReturnType<typeof requestTicketDecisionAnalysisGet>>
  >({
    queryKey: ticket
      ? getRequestTicketDecisionAnalysisGetQueryKey(id)
      : getAccessRequestDecisionAnalysisGetQueryKey(id, params),
    enabled: open,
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
  const feedback = useManagerAction({
    mutationFn: (verdict: (typeof VERDICT)[keyof typeof VERDICT]) =>
      accessRequestDecisionAnalysisFeedback(id, { verdict }, params),
    invalidate: [],
    successMessage: () => translate('analysis.feedbackSaved')
  })
  return (
    <section
      className={inQueue ? 'space-y-3 rounded-lg bg-surface-subtle p-4' : 'space-y-3 border-y border-border/50 py-4'}
      aria-label={translate(inQueue ? 'analysis.result' : 'analysis.title')}
    >
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h3 className='text-sm font-semibold'>{translate(inQueue ? 'analysis.result' : 'analysis.title')}</h3>
          {(!inQueue || !open) && (
            <p className='mt-1 text-sm text-muted-foreground'>
              {translate(inQueue ? 'analysis.resultHint' : 'analysis.hint')}
            </p>
          )}
        </div>
        <ManagerButton
          aria-expanded={open}
          onClick={() => {
            if (!open) started.current = Date.now()
            setOpen(!open)
          }}
        >
          {translate(open ? 'analysis.hide' : inQueue ? 'analysis.run' : 'analysis.open')}
        </ManagerButton>
      </div>
      {open && (
        <>
          <ManagerQueryState query={query} empty={query.isSuccess && !analysis} />
          {analysis && inQueue && (
            <div className='space-y-4 border-t border-border/70 pt-4 text-sm'>
              <div className='flex flex-wrap items-start justify-between gap-x-4 gap-y-2'>
                <div className='space-y-1'>
                  <p className='text-xs font-medium text-muted-foreground'>{translate('analysis.assessmentLevel')}</p>
                  <p className='font-semibold'>
                    {translate(`analysis.levels.${analysis.level}`, { defaultValue: translate('unknownStatus') })}
                    {analysis.provisional && (
                      <span className='ml-2 text-xs font-normal text-muted-foreground'>
                        ({translate('analysis.provisional')})
                      </span>
                    )}
                  </p>
                </div>
                {analysis.simulated && (
                  <span className='text-xs font-medium text-warning-ink'>{translate('analysis.simulated')}</span>
                )}
              </div>
              {analysis.modelStatus !== ANALYSIS_MODEL_STATUS.DONE && (
                <p className='text-xs leading-relaxed text-muted-foreground'>
                  {translate(`analysis.model.${analysis.modelStatus}`, { defaultValue: translate('unknownStatus') })}
                </p>
              )}
              <div>
                <div className='flex items-center gap-2 text-xs font-semibold text-muted-foreground'>
                  <ListChecks aria-hidden='true' className='size-4 shrink-0' />
                  {translate('analysis.keyPoints')}
                </div>
                {analysis.findings.length > 0 ? (
                  <ul className='mt-2 divide-y divide-border/60'>
                    {analysis.findings.map((finding, index) => (
                      <li key={index} className='flex items-start gap-2 py-2 leading-relaxed'>
                        <ArrowRight aria-hidden='true' className='mt-0.5 size-4 shrink-0 text-muted-foreground' />
                        <span className='min-w-0 [overflow-wrap:anywhere]'>{finding.sentence}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className='mt-3 flex items-start gap-2 text-muted-foreground'>
                    <CheckCircle2 aria-hidden='true' className='mt-0.5 size-4 shrink-0' />
                    {translate('analysis.noFindings')}
                  </p>
                )}
              </div>
            </div>
          )}
          {analysis && !inQueue && (
            <div className='space-y-3 text-sm'>
              <p className='font-semibold'>
                {translate(`analysis.levels.${analysis.level}`, { defaultValue: translate('unknownStatus') })}
              </p>
              {analysis.simulated && <p className='text-warning-ink'>{translate('analysis.simulated')}</p>}
              {!inQueue && <p>{translate('analysis.passed', analysis.policyPassed)}</p>}
              {(!inQueue || analysis.modelStatus !== ANALYSIS_MODEL_STATUS.DONE) && (
                <p className='text-muted-foreground'>
                  {translate(`analysis.model.${analysis.modelStatus}`, { defaultValue: translate('unknownStatus') })}
                </p>
              )}
              {analysis.findings.map((finding, index) => (
                <p key={index} className='font-medium [overflow-wrap:anywhere]'>
                  {finding.sentence}
                </p>
              ))}
              {!inQueue && (
                <details className='space-y-3'>
                  <summary className='cursor-pointer font-medium'>{translate('analysis.details')}</summary>
                  {analysis.policyChecks.map((check, index) => (
                    <p key={index}>
                      {check.questionCode}:{' '}
                      {translate(`analysis.check.${check.result}`, { defaultValue: translate('unknownStatus') })}
                    </p>
                  ))}
                  {analysis.facts.length > 0 && <p className='font-medium'>{translate('analysis.facts')}</p>}
                  <ul className='list-disc space-y-1 pl-5'>
                    {analysis.facts.map((fact, index) => (
                      <li key={index}>{fact.label}</li>
                    ))}
                  </ul>
                  {analysis.questions.length > 0 && <p className='font-medium'>{translate('analysis.questions')}</p>}
                  <ul className='list-disc space-y-1 pl-5'>
                    {analysis.questions.map((question, index) => (
                      <li key={index}>{question.text}</li>
                    ))}
                  </ul>
                </details>
              )}
              {!ticket && !inQueue && (
                <div className='flex flex-wrap gap-2'>
                  {Object.values(VERDICT).map((verdict) => (
                    <ManagerButton key={verdict} disabled={feedback.blocked} onClick={() => feedback.mutate(verdict)}>
                      {translate(`analysis.feedback.${verdict}`)}
                    </ManagerButton>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}
