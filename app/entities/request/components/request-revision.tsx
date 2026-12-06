import { useEffect, useId, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import axios from 'axios'
import { accessRequestSupplementAdd } from '~/shared/api/generated/operations/spend-submission/access-request-supplement-add'
import { accessRequestResubmit } from '~/shared/api/generated/operations/access-requests/access-request-resubmit'
import { getAccessRequestGetQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { getAccessRequestEventListQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-event-list'
import { getMeAccessRequestListQueryKey } from '~/shared/api/generated/operations/me/me-access-request-list'
import { getDepartmentAccessRequestListQueryKey } from '~/shared/api/generated/operations/access-requests/department-access-request-list'
import { requestContractErrorKey } from '../request-contract-errors'
import { RequestSupplementForm } from './request-supplement-form'
import { PlanSwitchRecovery } from './plan-switch-recovery'
import { PlanSwitchConflict, planSwitchConflictId } from './plan-switch-conflict'
import type { SupplementBodyDto } from '~/shared/api/generated/model/spend-submission/supplementBodyDto'
import { ACCESS_REQUEST_ROUTING } from '../enums/access-request-routing'

import type { AccessRequestResponseDtoDataRequest } from '~/shared/api/generated/model/access-requests/accessRequestResponseDtoDataRequest'
import { SPEND_STAGE } from '../enums/spend-stage'
import { validationIssues } from '~/shared/api/validation-issues'
import { invalidateRequestMutation } from '../request-query-invalidation'

export function RequestRevision({
  id,
  group,
  departmentId,
  termMonths,
  request,
  onOpenRequest,
  planSwitchRecovery = false,
  requestTab = 'request-detail'
}: {
  id: string
  group: boolean
  departmentId: string
  /** Current "Thời gian dùng" of the request; a supplement may only shorten it. */
  termMonths?: number | null
  onOpenRequest?: (id: string) => void
  planSwitchRecovery?: boolean
  requestTab?: 'request-detail' | 'request-approval'
  request?: Pick<AccessRequestResponseDtoDataRequest, 'routing' | 'spend' | 'needDecision' | 'plan'> &
    Partial<Pick<AccessRequestResponseDtoDataRequest, 'latestReply'>>
}) {
  const { t: translate } = useTranslation('requestFlow')
  const client = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [replyNote, setReplyNote] = useState('')
  const [serverRequiresReply, setServerRequiresReply] = useState(false)
  const [requiresNewRequest, setRequiresNewRequest] = useState(false)
  const replyHintId = useId()
  const humanReturn =
    request?.needDecision?.decision === 'RETURNED' &&
    (!request.latestReply || Date.parse(request.needDecision.decidedAt) > Date.parse(request.latestReply.createdAt))
  // Spend-only returns are not identified in this response; preserve the server-required fallback.
  const replyRequired = serverRequiresReply || humanReturn
  const [uncertain, setUncertain] = useState(false)
  const [retrySeconds, setRetrySeconds] = useState(0)
  useEffect(() => {
    if (!retrySeconds) return
    const timer = window.setTimeout(() => setRetrySeconds((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [retrySeconds])
  const locked = useRef(false)
  const canSupplement =
    request?.routing.mode === ACCESS_REQUEST_ROUTING.ONE_STEP &&
    request.spend?.stage === SPEND_STAGE.RETURNED_TO_REQUESTER
  const mutation = useMutation({
    retry: false,
    mutationFn: async (body?: SupplementBodyDto) => {
      if (!body) return accessRequestResubmit(id, replyNote.trim() ? { replyNote: replyNote.trim() } : undefined)
      if (!canSupplement) throw new Error('Supplement not allowed')
      return accessRequestSupplementAdd(id, body)
    },
    onSuccess: () => {
      setEditing(false)
      setReplyNote('')
      toast.success(translate('saved'), { id: 'request-revision' })
    },
    onError: (error) => {
      const code = axios.isAxiosError(error) ? error.response?.data?.error?.code : undefined
      if (code === 'ACCESS_REQUEST.HOLDS_OTHER_PLAN' || code === 'ACCESS_REQUEST.SWITCH_SOURCE_INVALID')
        setRequiresNewRequest(true)
      if (axios.isAxiosError(error) && error.response?.data?.error?.code === 'ACCESS_REQUEST.REPLY_NOTE_REQUIRED')
        setServerRequiresReply(true)
      const unknown = axios.isAxiosError(error) && (!error.response || error.response.status >= 500)
      if (unknown) setUncertain(true)
      if (axios.isAxiosError(error) && error.response?.status === 429) {
        const seconds = Number(error.response.headers['retry-after'] ?? 60)
        setRetrySeconds(Number.isFinite(seconds) ? Math.max(1, Math.ceil(seconds)) : 60)
      }
      toast.error(translate(unknown ? 'outcomeUnknown' : (requestContractErrorKey(error) ?? 'error')), {
        id: 'request-revision'
      })
    },
    onSettled: async () => {
      await invalidateRequestMutation(client, [
        getAccessRequestGetQueryKey(id),
        getAccessRequestEventListQueryKey(id),
        getMeAccessRequestListQueryKey(),
        getDepartmentAccessRequestListQueryKey(departmentId)
      ])
      locked.current = false
    }
  })
  const submit = (form?: SupplementBodyDto) => {
    if (!locked.current && !uncertain && !retrySeconds && !requiresNewRequest) {
      if (!form && ((replyRequired && !replyNote.trim()) || replyNote.trim().length > 1000)) return
      locked.current = true
      mutation.mutate(form)
    }
  }
  const buttonClass = 'min-h-11 rounded-md border border-border px-4 py-2 text-sm disabled:opacity-50'
  return (
    <section className='space-y-4 border-t border-border/60 pt-4'>
      <h3 className='font-semibold'>{translate('returned')}</h3>
      {uncertain && (
        <div>
          <p role='status' className='text-sm text-warning'>
            {translate('outcomeUnknown')}
          </p>
          <button className={buttonClass} onClick={() => window.location.reload()}>
            {translate('reload')}
          </button>
        </div>
      )}
      {!!retrySeconds && (
        <p role='status' className='text-sm'>
          {translate('retryAfter', { seconds: retrySeconds })}
        </p>
      )}
      {!canSupplement && <p className='text-sm text-muted-foreground'>{translate('resubmitOnlyHint')}</p>}
      {planSwitchRecovery && <PlanSwitchRecovery error={mutation.error} context='resubmit' requestTab={requestTab} />}
      {!planSwitchRecovery && requiresNewRequest && (
        <p role='status' className='text-sm text-warning-ink'>
          {translate('planSwitch.resubmitNew')}
        </p>
      )}
      {!planSwitchRecovery && (
        <PlanSwitchConflict requestId={planSwitchConflictId(mutation.error)} onOpenRequest={onOpenRequest} />
      )}
      {
        <label className='grid gap-2 text-sm font-medium'>
          {translate('ticket.replyLabel')}
          <textarea
            aria-label={translate('ticket.replyLabel')}
            aria-describedby={replyHintId}
            aria-required={replyRequired}
            required={replyRequired}
            value={replyNote}
            onChange={(event) => setReplyNote(event.target.value)}
            maxLength={1000}
            rows={3}
            disabled={mutation.isPending || uncertain || retrySeconds > 0}
            className='min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-base md:text-sm'
          />
          <span id={replyHintId} className='text-xs font-normal text-muted-foreground'>
            {translate('ticket.replyHint')}
          </span>
        </label>
      }
      {canSupplement && editing && (
        <RequestSupplementForm
          id={id}
          planId={request?.plan?.planId}
          termMonths={termMonths}
          group={group}
          disabled={mutation.isPending || uncertain || !!retrySeconds}
          onSubmit={submit}
          issues={validationIssues(mutation.error)}
        />
      )}
      <div className='flex flex-wrap justify-end gap-3'>
        {canSupplement && (
          <button
            className={buttonClass}
            disabled={mutation.isPending || uncertain || !!retrySeconds}
            onClick={() => setEditing(!editing)}
          >
            {translate(editing ? 'cancel' : 'revise')}
          </button>
        )}
        <button
          className={`${buttonClass} bg-primary text-primary-foreground`}
          aria-busy={mutation.isPending}
          disabled={
            mutation.isPending ||
            uncertain ||
            editing ||
            !!retrySeconds ||
            requiresNewRequest ||
            (replyRequired && !replyNote.trim())
          }
          onClick={() => submit()}
        >
          {translate('resubmit')}
        </button>
      </div>
    </section>
  )
}
