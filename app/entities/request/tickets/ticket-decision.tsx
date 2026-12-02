import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import axios from 'axios'
import { CheckCircle2, Undo2, XCircle } from 'lucide-react'
import { recordAdminRetryDelay, useAdminRetryDelay } from '~/shared/lib/use-retry-delay'
import type {
  TicketDecideBodyDto,
  TicketDecideBodyDtoConfirmationsItem,
  TicketDecideBodyDtoDecision,
  TicketResponseDtoDataTicket
} from '~/shared/api/generated/model/request-tickets'
import { TicketNeedDecisionResponseDtoDataResultsItemOutcome } from '~/shared/api/generated/model/request-tickets'
import { requestTicketNeedDecide } from '~/shared/api/generated/operations/request-tickets/request-ticket-need-decide'
import { requestTicketSpendDecide } from '~/shared/api/generated/operations/request-tickets/request-ticket-spend-decide'
import { usePolicyChecklist } from '~/entities/policy/hooks/use-policy-checklist'
import { PolicyChecklist, useChecklistNoReason } from '~/entities/policy/components/policy-checklist'
import { POLICY_STEP } from '~/entities/policy/policy-steps'
import { isPolicyVersionChanged, policyErrorKey } from '~/entities/policy/policy-errors'
import { TicketResults, type TicketResult } from './ticket-results'
import { refreshTicket, useTicketQueue, type TicketDecisionKind } from './ticket-queries'
import { ticketButtonClass, ticketInputClass, ticketPrimaryClass } from './ticket-ui'
import { requestContractErrorKey } from '../request-contract-errors'

interface TicketCrossCheckItem {
  requestId: string
  questionCode: string
  heldPlanName?: string
  heldPlans?: { planName?: string; applicationName?: string }[]
  groupName?: string
}

function filterConfirmations(confirmations: TicketDecideBodyDto['confirmations'], requestId: string) {
  const matched = confirmations?.filter((entry) => entry.requestId === requestId)
  return matched?.length ? matched : undefined
}

function buildRetryBody(
  retryMap: Map<string, TicketDecideBodyDto>,
  orderedIds: string[],
  fallback?: TicketDecideBodyDto
): TicketDecideBodyDto | null {
  const remainingIds = orderedIds.filter((requestId) => retryMap.has(requestId))
  if (!remainingIds.length) return fallback ?? null
  const first = retryMap.get(remainingIds[0])
  if (!first) return fallback ?? null
  const confirmations = remainingIds.flatMap((requestId) => retryMap.get(requestId)?.confirmations ?? [])
  return {
    ...first,
    requestIds: remainingIds,
    ...(confirmations.length ? { confirmations } : { confirmations: undefined })
  }
}

export function TicketDecision({
  ticket,
  kind,
  blocked,
  managerLayout = false,
  analysisId
}: {
  ticket: TicketResponseDtoDataTicket
  kind: TicketDecisionKind
  blocked: boolean
  managerLayout?: boolean
  analysisId?: string | null
}) {
  const { t } = useTranslation('requestFlow')
  const { t: policyText } = useTranslation('policy')
  const client = useQueryClient()
  const retrySeconds = useAdminRetryDelay()
  const queue = useTicketQueue(ticket.id, kind)
  const eligible = ticket.items.filter(
    (item) => queue.data?.includes(item.requestId) && (kind !== 'spend' || item.routingMode === 'ONE_STEP')
  )
  const [chosen, setChosen] = useState<string[] | null>(null)
  const selected = eligible
    .filter((item) => chosen === null || chosen.includes(item.requestId))
    .map((item) => item.requestId)
  const [decision, setDecision] = useState<TicketDecideBodyDtoDecision | ''>('')
  const [reason, setReason] = useState('')
  const [results, setResults] = useState<TicketResult[]>([])
  const resultsRef = useRef<TicketResult[]>([])
  const retryEntriesRef = useRef<Map<string, TicketDecideBodyDto>>(new Map())
  const [retryBody, setRetryBody] = useState<TicketDecideBodyDto | null>(null)
  const [crossCheck, setCrossCheck] = useState<{
    body: TicketDecideBodyDto
    items: TicketCrossCheckItem[]
    checked: boolean[]
    notes: string[]
  } | null>(null)
  const checklist = usePolicyChecklist(kind === 'need' ? POLICY_STEP.NEED_REVIEW : POLICY_STEP.SPEND_DECISION)
  const noReason = useChecklistNoReason(checklist)
  const lock = useRef(false)
  const recordRetryEntries = (ids: string[], body: TicketDecideBodyDto) => {
    ids.forEach((requestId) => {
      retryEntriesRef.current.set(requestId, {
        ...body,
        requestIds: [requestId],
        confirmations: filterConfirmations(body.confirmations, requestId)
      })
    })
  }
  const ticketOrder = ticket.items.map((item) => item.requestId)
  const mutation = useMutation({
    retry: false,
    mutationFn: async (
      body: TicketDecideBodyDto
    ): Promise<
      Awaited<ReturnType<typeof requestTicketNeedDecide>> | Awaited<ReturnType<typeof requestTicketSpendDecide>>
    > => (kind === 'need' ? requestTicketNeedDecide(ticket.id, body) : requestTicketSpendDecide(ticket.id, body)),
    onSuccess: async (response, body) => {
      const items = response.data?.results
      if (
        !items ||
        items.some(
          (item) => !Object.values(TicketNeedDecisionResponseDtoDataResultsItemOutcome).includes(item.outcome)
        ) ||
        items.length !== body.requestIds.length ||
        new Set(items.map((item) => item.requestId)).size !== body.requestIds.length ||
        !body.requestIds.every((id) => items.some((item) => item.requestId === id))
      ) {
        recordRetryEntries(body.requestIds, body)
        setRetryBody(buildRetryBody(retryEntriesRef.current, ticketOrder, body))
        toast.error(t('ticket.unknown'), { id: 'ticket-decision' })
      } else {
        const merged = new Map(resultsRef.current.map((item) => [item.requestId, item]))
        items.forEach((item) => merged.set(item.requestId, item))
        const mergedResults = ticket.items.flatMap((item) => {
          const result = merged.get(item.requestId)
          return result ? [result] : []
        })
        resultsRef.current = mergedResults
        setResults(mergedResults)
        items.forEach((item) => {
          if (item.outcome === 'RETRYABLE') recordRetryEntries([item.requestId], body)
          else retryEntriesRef.current.delete(item.requestId)
        })
        const retryIds = mergedResults
          .filter((item) => item.outcome === 'RETRYABLE' && retryEntriesRef.current.has(item.requestId))
          .map((item) => item.requestId)
        setRetryBody(buildRetryBody(retryEntriesRef.current, retryIds))
        const crossCheckResults = items.filter(
          (item) => item.reason === 'CROSS_CHECK_UNCONFIRMED' || item.reason === 'CROSS_CHECK_PENDING'
        )
        const crossCheckItems: TicketCrossCheckItem[] = crossCheckResults.flatMap((item) =>
          'mismatches' in item && Array.isArray(item.mismatches)
            ? item.mismatches.map((mismatch) => ({
                requestId: item.requestId,
                questionCode: mismatch.questionCode,
                heldPlanName: mismatch.heldPlanName,
                heldPlans: mismatch.heldPlans,
                groupName: mismatch.groupName
              }))
            : []
        )
        if (crossCheckItems.length > 0) {
          const crossCheckIds = crossCheckResults.map((item) => item.requestId)
          setCrossCheck({
            body: { ...body, requestIds: crossCheckIds },
            items: crossCheckItems,
            checked: crossCheckItems.map(() => false),
            notes: crossCheckItems.map(() => '')
          })
          setChosen(crossCheckIds)
        } else {
          setCrossCheck(null)
          setChosen(retryIds)
          const partial = mergedResults.some((item) => item.outcome === 'SKIPPED' || item.outcome === 'RETRYABLE')
          if (partial) toast.warning(t('ticket.partial'), { id: 'ticket-decision' })
          else toast.success(t('ticket.saved'), { id: 'ticket-decision' })
        }
      }
      await refreshTicket(client, ticket.id, body.requestIds, ticket.department.id)
    },
    onError: async (error, body) => {
      recordAdminRetryDelay(client, error)
      const unknown = axios.isAxiosError(error) && (!error.response || error.response.status >= 500)
      if (unknown) {
        recordRetryEntries(body.requestIds, body)
        setRetryBody(buildRetryBody(retryEntriesRef.current, ticketOrder, body))
      } else if (retryEntriesRef.current.size === 0) {
        setRetryBody(null)
      }
      if (isPolicyVersionChanged(error)) checklist.reload()
      const key = policyErrorKey(error)
      const requestKey = requestContractErrorKey(error)
      toast.error(key ? policyText(key) : requestKey ? t(requestKey) : t(unknown ? 'ticket.unknown' : 'ticket.error'), {
        id: 'ticket-decision'
      })
      await refreshTicket(client, ticket.id, body.requestIds, ticket.department.id)
    },
    onSettled: () => {
      lock.current = false
    }
  })
  const submit = (body: TicketDecideBodyDto) => {
    if (!lock.current && !blocked) {
      lock.current = true
      mutation.mutate(body)
    }
  }
  const disabled = blocked || mutation.isPending || queue.isFetching || queue.isError || retrySeconds > 0
  const effectiveReason = reason.trim() || noReason
  const labels = new Map(
    ticket.items.map((item) => [item.requestId, `${t('ticket.item', { position: item.position })} · ${item.plan.name}`])
  )
  return (
    <section className='space-y-5 rounded-xl border border-border/60 bg-surface p-4 sm:p-6'>
      <h2 className='text-lg font-semibold'>{t('ticket.decision')}</h2>
      {queue.isPending && <p role='status'>{t('ticket.loading')}</p>}
      {queue.isError && (
        <p role='alert'>
          {t('ticket.loadError')}{' '}
          <button type='button' className={ticketButtonClass} onClick={() => void queue.refetch()}>
            {t('ticket.retry')}
          </button>
        </p>
      )}
      {queue.isSuccess && !eligible.length && <p className='text-sm text-muted-foreground'>{t('ticket.noAssigned')}</p>}
      {eligible.length > 0 && (
        <form
          className='space-y-5'
          onSubmit={(event) => {
            event.preventDefault()
            if (
              !disabled &&
              decision &&
              selected.length &&
              checklist.body &&
              (decision !== 'APPROVE' || !checklist.hasNo) &&
              (decision === 'APPROVE' || effectiveReason)
            )
              submit({
                requestIds: selected,
                decision,
                ...(decision !== 'APPROVE' ? { reason: effectiveReason } : {}),
                checklist: checklist.body,
                ...(analysisId ? { analysisId } : {})
              })
          }}
        >
          <fieldset disabled={disabled || !!retryBody} className='space-y-3'>
            <legend className='mb-3 text-sm text-muted-foreground'>
              {t('ticket.selected', { count: selected.length })}
            </legend>
            {eligible.map((item) => (
              <label key={item.requestId} className='flex min-h-11 items-center gap-3 text-sm'>
                <input
                  type='checkbox'
                  aria-label={t('ticket.select', { position: item.position })}
                  checked={selected.includes(item.requestId)}
                  onChange={(event) =>
                    setChosen(
                      event.target.checked
                        ? [...selected, item.requestId]
                        : selected.filter((id) => id !== item.requestId)
                    )
                  }
                />
                <span>{labels.get(item.requestId)}</span>
              </label>
            ))}
            <PolicyChecklist checklist={checklist} disabled={disabled} />
            <div className={managerLayout ? 'grid gap-2 sm:grid-cols-3' : 'flex flex-wrap gap-4'}>
              {(['APPROVE', 'REJECT', 'RETURN'] as const).map((value) => {
                const Icon = value === 'APPROVE' ? CheckCircle2 : value === 'REJECT' ? XCircle : Undo2
                const selected = decision === value
                const locked = disabled || (value === 'APPROVE' && checklist.hasNo)
                return (
                  <label
                    key={value}
                    className={
                      managerLayout
                        ? `flex min-h-14 cursor-pointer items-center gap-2 rounded-md border p-3.5 text-sm font-semibold transition-colors ${selected ? 'border-primary/50 bg-primary-soft/40 ring-1 ring-primary/30' : 'border-border/70 bg-surface hover:bg-surface-subtle/60'} ${locked ? 'cursor-not-allowed opacity-50' : ''}`
                        : 'flex min-h-11 items-center gap-2 text-sm'
                    }
                  >
                    <input
                      type='radio'
                      name={`ticket-decision-${ticket.id}`}
                      value={value}
                      checked={decision === value}
                      disabled={locked}
                      onChange={() => setDecision(value)}
                      className={managerLayout ? 'size-4' : undefined}
                    />
                    {managerLayout && (
                      <Icon
                        aria-hidden
                        strokeWidth={1.5}
                        className={`size-4 ${selected ? 'text-primary-ink' : 'text-muted-foreground'}`}
                      />
                    )}
                    {t(`ticket.${value}`)}
                  </label>
                )
              })}
            </div>
            {decision && decision !== 'APPROVE' && (
              <label className='grid gap-2 text-sm font-medium'>
                {t('ticket.decisionReason')}
                <textarea
                  required={!noReason}
                  maxLength={1000}
                  rows={3}
                  value={reason}
                  placeholder={noReason || undefined}
                  onChange={(event) => setReason(event.target.value)}
                  className={ticketInputClass}
                />
              </label>
            )}
          </fieldset>
          <div className='flex justify-end'>
            <button
              className={ticketPrimaryClass}
              type='submit'
              disabled={
                disabled ||
                !!retryBody ||
                !selected.length ||
                !decision ||
                !checklist.body ||
                (decision === 'APPROVE' && checklist.hasNo) ||
                (decision !== 'APPROVE' && !effectiveReason)
              }
            >
              {t(mutation.isPending ? 'ticket.sending' : 'ticket.confirm')}
            </button>
          </div>
        </form>
      )}
      {retryBody && (
        <button
          type='button'
          className={ticketButtonClass}
          disabled={disabled || !checklist.matches(retryBody.checklist)}
          onClick={() => submit(retryBody)}
        >
          {t('ticket.retry')}
        </button>
      )}
      {retryBody &&
        !checklist.query.isFetching &&
        !checklist.query.isError &&
        !checklist.matches(retryBody.checklist) && (
          <button
            type='button'
            className={ticketButtonClass}
            disabled={disabled}
            onClick={() => {
              retryEntriesRef.current.clear()
              resultsRef.current = []
              setResults([])
              setRetryBody(null)
              setChosen(null)
              setDecision('')
              setReason('')
              checklist.reload()
            }}
          >
            {t('ticket.reviewAgain')}
          </button>
        )}
      {crossCheck && (
        <section
          aria-label={t('ticket.crossCheck.title')}
          className='space-y-4 rounded-lg border border-warning/40 bg-warning/5 p-4'
        >
          <div className='space-y-1'>
            <h3 className='text-base font-semibold'>{t('ticket.crossCheck.title')}</h3>
            <p className='text-sm text-muted-foreground'>{t('ticket.crossCheck.hint')}</p>
          </div>
          {crossCheck.items.map((item, index) => {
            const heldPlan =
              item.heldPlanName ??
              (item.heldPlans
                ?.map((plan) => [plan.applicationName, plan.planName].filter(Boolean).join(' · '))
                .filter(Boolean)
                .join(', ') ||
                t('unknown'))
            return (
              <div
                key={`${item.requestId}-${item.questionCode}-${index}`}
                className='space-y-2 border-b border-border/50 pb-4 last:border-b-0 last:pb-0'
              >
                <p className='text-sm font-medium'>{labels.get(item.requestId) ?? item.requestId}</p>
                <p className='text-sm'>
                  {t('ticket.crossCheck.details', {
                    question: item.questionCode,
                    plan: heldPlan,
                    group: item.groupName ?? t('unknown')
                  })}
                </p>
                <label className='flex min-h-11 items-center gap-2 text-sm'>
                  <input
                    type='checkbox'
                    disabled={disabled}
                    checked={crossCheck.checked[index]}
                    onChange={(event) =>
                      setCrossCheck((previous) =>
                        previous
                          ? {
                              ...previous,
                              checked: previous.checked.map((value, position) =>
                                position === index ? event.target.checked : value
                              )
                            }
                          : null
                      )
                    }
                  />
                  {t('ticket.crossCheck.confirm')}
                </label>
                <label className='block space-y-1 text-sm'>
                  <span>{t('ticket.crossCheck.note')}</span>
                  <textarea
                    rows={2}
                    maxLength={500}
                    disabled={disabled}
                    className={ticketInputClass}
                    value={crossCheck.notes[index]}
                    onChange={(event) =>
                      setCrossCheck((previous) =>
                        previous
                          ? {
                              ...previous,
                              notes: previous.notes.map((value, position) =>
                                position === index ? event.target.value : value
                              )
                            }
                          : null
                      )
                    }
                  />
                </label>
              </div>
            )
          })}
          <div className='flex justify-end gap-3'>
            <button type='button' className={ticketButtonClass} disabled={disabled} onClick={() => setCrossCheck(null)}>
              {t('ticket.cancel')}
            </button>
            <button
              type='button'
              className={ticketPrimaryClass}
              disabled={disabled || !crossCheck.checked.every(Boolean)}
              onClick={() => {
                const confirmations: TicketDecideBodyDtoConfirmationsItem[] = crossCheck.items.map((item, index) => ({
                  requestId: item.requestId,
                  questionCode: item.questionCode,
                  ...(crossCheck.notes[index]?.trim() ? { note: crossCheck.notes[index].trim() } : {})
                }))
                submit({
                  ...crossCheck.body,
                  confirmations,
                  ...(analysisId ? { analysisId } : {})
                })
              }}
            >
              {t('ticket.crossCheck.submit')}
            </button>
          </div>
        </section>
      )}
      <TicketResults results={results} labels={labels} />
    </section>
  )
}
