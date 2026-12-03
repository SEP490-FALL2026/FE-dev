import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { MessageSquareText } from 'lucide-react'
import { accessRequestDecisionAnalysisFeedback } from '~/shared/api/generated/operations/ai-assist/access-request-decision-analysis-feedback'
import { DecisionAnalysisFeedbackBodyDtoVerdict as VERDICT } from '~/shared/api/generated/model/ai-assist/decisionAnalysisFeedbackBodyDtoVerdict'
import type { DecisionAnalysisFeedbackBodyDto } from '~/shared/api/generated/model/ai-assist/decisionAnalysisFeedbackBodyDto'
import { useManagerAction } from '../../shared/hooks/use-manager-action'
import { ManagerButton } from '../../shared/components/manager-api-ui'
import { getManagerError } from '../../shared/hooks/manager-errors'

export function AnalysisFeedback({
  analysisId,
  onInvalid,
  requestId,
  employeeId,
  target
}: {
  analysisId: string | null
  onInvalid: (reason: 'forbidden' | 'missing') => void
  requestId: string
  employeeId?: string
  target: Pick<DecisionAnalysisFeedbackBodyDto, 'findingCode' | 'factCode'>
}) {
  const { t: translate } = useTranslation('manager')
  const client = useQueryClient()
  const feedbackKey = [
    'decision-analysis-feedback',
    requestId,
    employeeId ?? null,
    analysisId,
    target.findingCode ?? null,
    target.factCode ?? null
  ]
  const marker = useQuery({ queryKey: feedbackKey, queryFn: () => false, enabled: false }).data
  const saved = marker === true
  const [note, setNote] = useState('')
  const action = useManagerAction({
    mutationFn: async (verdict: DecisionAnalysisFeedbackBodyDto['verdict']) => {
      client.setQueryData(feedbackKey, 'pending')
      try {
        const result = await accessRequestDecisionAnalysisFeedback(
          requestId,
          { ...target, verdict, ...(note.trim() ? { note: note.trim() } : {}) },
          employeeId ? { employeeId } : undefined
        )
        client.setQueryData(feedbackKey, true)
        return result
      } catch (error) {
        const failure = getManagerError(error, true)
        if (failure.key === 'unknownOutcome') client.setQueryData(feedbackKey, 'unknown')
        else client.setQueryData(feedbackKey, false)
        throw error
      }
    },
    invalidate: [],
    onError: (error) => {
      const reason = getManagerError(error).key
      if (reason === 'forbidden' || reason === 'missing') onInvalid(reason)
    },
    successMessage: () => translate('analysis.feedbackSaved')
  })
  return (
    <details className='group/feedback'>
      <summary className='inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary-ink [&::-webkit-details-marker]:hidden'>
        <MessageSquareText aria-hidden='true' strokeWidth={1.5} className='size-3.5' />
        {translate(saved ? 'analysis.feedbackSaved' : 'analysis.feedbackAction')}
      </summary>
      <div className='space-y-2 pb-2'>
        <label className='block space-y-1 text-xs text-muted-foreground'>
          <span>{translate('analysis.feedbackNote')}</span>
          <input
            className='block w-full max-w-sm rounded-md border border-border bg-surface px-3 py-2 text-base text-foreground md:text-sm'
            value={note}
            maxLength={500}
            disabled={Boolean(marker) || action.blocked}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <div className='flex flex-wrap gap-2'>
          {Object.values(VERDICT).map((verdict) => (
            <ManagerButton
              key={verdict}
              disabled={Boolean(marker) || action.blocked}
              onClick={() => action.mutate(verdict)}
            >
              {translate(`analysis.feedback.${verdict}`)}
            </ManagerButton>
          ))}
        </div>
      </div>
    </details>
  )
}
