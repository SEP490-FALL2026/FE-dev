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
import { DecisionAnalysisResponseDtoDataAnalysisModelStatus as MODEL_STATUS } from '~/shared/api/generated/model/ai-assist/decisionAnalysisResponseDtoDataAnalysisModelStatus'
import { DecisionAnalysisResponseDtoDataAnalysisPolicyChecksItemResult as POLICY_CHECK } from '~/shared/api/generated/model/ai-assist/decisionAnalysisResponseDtoDataAnalysisPolicyChecksItemResult'
import { ApprovalsButton } from '../../shared/components/approvals-ui'
import { ApprovalsQueryState } from '../../shared/components/approvals-query-state'

export function SpendDecisionAnalysis({
  id,
  employeeId,
  ticket = false,
  names = {}
}: {
  id: string
  employeeId?: string
  ticket?: boolean
  names?: Record<string, string>
}) {
  const { t: translate } = useTranslation('approvalsSpend')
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
      if (state.state.error || state.state.data?.data?.analysis.modelStatus !== MODEL_STATUS.PENDING) return false
      const elapsed = Date.now() - started.current
      return elapsed > 15 * 60_000 ? false : elapsed < 120_000 ? 3000 : 15000
    }
  })
  const analysis = !query.isError ? query.data?.data?.analysis : undefined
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
            </div>
          ) : (
            <p className='text-sm text-muted-foreground'>{translate('decisionAnalysis.empty')}</p>
          )}
        </ApprovalsQueryState>
      )}
    </section>
  )
}
