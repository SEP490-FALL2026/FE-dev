import { useId, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { usePolicyStepGet } from '~/shared/api/generated/operations/policies/policy-step-get'
import { ghostSeatEscalationCreate } from '~/shared/api/generated/operations/ghost-seats/ghost-seat-escalation-create'
import type { EscalationBodyDto, EscalationResponseDtoDataResultsItem } from '~/shared/api/generated/model'
import { ItQueryState } from '../../shared/components/it-query-state'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { OptimizationPolicyChecklist } from './optimization-policy-checklist'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { getGhostSeatRecommendationListQueryKey } from '~/shared/api/generated/operations/ghost-seats/ghost-seat-recommendation-list'

export function OptimizationEscalation({
  ids,
  labels,
  onClose
}: {
  ids: string[]
  labels: Record<string, string>
  onClose: (completed: boolean) => void
}) {
  const { t } = useTranslation('itOptimization')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const policy = usePolicyStepGet('POL-USAGE', '5.3')
  const [answerState, setAnswerState] = useState<{ versionId: string; values: Record<string, 'YES' | 'NO'> }>({
    versionId: '',
    values: {}
  })
  const selectionTitleId = useId()
  const [note, setNote] = useState('')
  const [results, setResults] = useState<EscalationResponseDtoDataResultsItem[]>()
  // Bind retries to the exact batch, policy version and answers, including after an uncertain response.
  const attempts = useRef(new Map<string, string>())
  const feedback = useItMutationFeedback([getGhostSeatRecommendationListQueryKey()])
  const submit = useMutation({
    mutationFn: (body: EscalationBodyDto) => {
      const fingerprint = JSON.stringify(body)
      let key = attempts.current.get(fingerprint)
      if (!key) {
        key = crypto.randomUUID()
        attempts.current.set(fingerprint, key)
      }
      return ghostSeatEscalationCreate(body, { headers: { 'Idempotency-Key': key } })
    },
    ...feedback,
    onError: async (error) => {
      await feedback.onError(error)
      await policy.refetch()
      setAnswerState({ versionId: '', values: {} })
    },
    onSuccess: async (response) => {
      await feedback.onSuccess()
      if (response.data) setResults(response.data.results)
    }
  })
  const current = !policy.isError ? policy.data?.data : null
  const answers = current && answerState.versionId === current.policyVersionId ? answerState.values : {}
  const questions = current?.step.checklist.filter((item) => item.check === 'PERSON') ?? []
  const ready =
    !!current &&
    !policy.isFetching &&
    ids.length > 0 &&
    ids.length <= 100 &&
    questions.every((item) => answers[item.code] === 'YES')
  return (
    <ItFormDialog
      size='large'
      title={results ? t('result') : t('escalate')}
      onClose={() => onClose(!!results)}
      pending={submit.isPending}
      hideCancel={!!results}
      submitLabel={results ? t('close') : t('confirmSend')}
      submitDisabled={!results && !ready}
      onSubmit={(event) => {
        event.preventDefault()
        if (results) {
          onClose(true)
          return
        }
        if (ready && current && !submit.isPending)
          submit.mutate({
            recommendationIds: ids,
            ...(note.trim() ? { note: note.trim() } : {}),
            checklist: {
              policyVersionId: current.policyVersionId,
              answers: questions.map((item) => ({ itemCode: item.code, answer: answers[item.code] }))
            }
          })
      }}
    >
      {results ? (
        <ul className='divide-y divide-border rounded-lg border border-border bg-surface'>
          {results.map((result) => (
            <li key={result.recommendationId} className='space-y-2 p-4'>
              <p>{labels[result.recommendationId] ?? t('unavailable')}</p>
              <p>
                {t(result.outcome)} ·{' '}
                {result.reason
                  ? t(result.reason)
                  : result.state === 'WAITING_FOR_HEAD'
                    ? t('missingHead')
                    : t('optimization.states.AWAITING_DECISION')}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <ItQueryState query={policy}>
            {current && (
              <OptimizationPolicyChecklist
                policy={current}
                answers={answers}
                disabled={submit.isPending || policy.isFetching}
                onAnswer={(code, answer) =>
                  setAnswerState({ versionId: current.policyVersionId, values: { ...answers, [code]: answer } })
                }
                onAcknowledge={(checked) =>
                  setAnswerState({
                    versionId: current.policyVersionId,
                    values: checked ? Object.fromEntries(questions.map((item) => [item.code, 'YES' as const])) : {}
                  })
                }
              />
            )}
            {!current && <p className='text-sm text-muted-foreground'>{t('policyUnavailable')}</p>}
          </ItQueryState>
          <section aria-labelledby={selectionTitleId} className='space-y-3'>
            <h3 id={selectionTitleId} className='flex items-center justify-between gap-2 text-sm font-semibold'>
              {t('selectedRecommendations')}
              <span className='rounded-md bg-primary-soft px-2 py-0.5 text-xs text-primary-ink tabular-nums'>
                {ids.length}
              </span>
            </h3>
            <ul className='max-h-36 space-y-2 overflow-y-auto rounded-lg border border-border bg-surface-subtle/50 p-3'>
              {ids.map((id) => (
                <li key={id} className='flex min-w-0 items-start gap-2 text-sm'>
                  <Check aria-hidden strokeWidth={1.5} className='mt-0.5 size-4 shrink-0 text-primary-ink' />
                  <span className='min-w-0 [overflow-wrap:anywhere]'>{labels[id]}</span>
                </li>
              ))}
            </ul>
          </section>
          <ItField label={t('note')} hint={t('noteHint')}>
            <textarea
              placeholder={translatePlaceholder('note')}
              className={itInputClass}
              value={note}
              maxLength={500}
              disabled={submit.isPending}
              onChange={(event) => setNote(event.target.value)}
            />
          </ItField>
        </>
      )}
    </ItFormDialog>
  )
}
