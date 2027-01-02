import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import axios from 'axios'
import { accessRequestPreview } from '~/shared/api/generated/operations/access-requests/access-request-preview'
import { accessRequestSubmit } from '~/shared/api/generated/operations/access-requests/access-request-submit'
import { groupRequestCheck } from '~/shared/api/generated/operations/group-requests/group-request-check'
import { groupRequestSubmit } from '~/shared/api/generated/operations/group-requests/group-request-submit'
import { useRequestablePlanGet } from '~/shared/api/generated/operations/requestable-software/requestable-plan-get'
import { getMeAccessRequestListQueryOptions } from '~/shared/api/generated/operations/me/me-access-request-list'
import type {
  RequestableApplicationPageResponseDtoDataItemsItem,
  RequestablePlanPageResponseDtoDataItemsItem
} from '~/shared/api/generated/model/requestable-software'
import { TicketApplicationPicker } from '../tickets/ticket-application-picker'
import { TicketPlanPicker } from '../tickets/ticket-plan-picker'
import { isGroupPlan } from '../is-group-plan'
import { TermMonthsField } from '../components/term-months-field'
import { PlanSwitchSourcePicker } from '../components/plan-switch-source-picker'
import { PlanSwitchConflict, planSwitchConflictId } from '../components/plan-switch-conflict'
import { PersonalGroupMembers, type PersonalGroupMember } from './personal-group-members'
import { requestContractErrorKey } from '../request-contract-errors'
import { ticketButtonClass, ticketInputClass, ticketPrimaryClass } from '../tickets/ticket-ui'
import { recordAdminRetryDelay, useAdminRetryDelay } from '~/shared/lib/use-retry-delay'

export function PersonalSoftwareForm({
  group,
  onCreated,
  onReview,
  onBusyChange,
  onDirty,
  onOpenRequest,
  disabled = false
}: {
  group: boolean
  onCreated: (id: string) => void
  onReview: () => void
  onBusyChange: (busy: boolean) => void
  onDirty: () => void
  onOpenRequest?: (id: string) => void
  disabled?: boolean
}) {
  const { t } = useTranslation('requestFlow')
  const client = useQueryClient()
  const [application, setApplication] = useState<RequestableApplicationPageResponseDtoDataItemsItem | null>(null)
  const [plan, setPlan] = useState<RequestablePlanPageResponseDtoDataItemsItem | null>(null)
  const [reason, setReason] = useState('')
  const [months, setMonths] = useState<number>()
  const [switchFromAssignmentId, setSwitchFromAssignmentId] = useState('')
  const [members, setMembers] = useState<PersonalGroupMember[]>([])
  const [uncertain, setUncertain] = useState(false)
  const lock = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const retrySeconds = useAdminRetryDelay()
  const detail = useRequestablePlanGet(plan?.id ?? '', { query: { enabled: !!plan, retry: false } })
  const body = {
    planId: plan?.id ?? '',
    businessReason: reason.trim(),
    ...(!group && switchFromAssignmentId ? { switchFromAssignmentId } : {}),
    ...(months == null ? {} : { termMonths: months })
  }
  const groupBody = { ...body, lines: members.map((member) => ({ employeeId: member.employeeId })) }
  const fingerprint = JSON.stringify(group ? groupBody : body)
  const feedback = (error: unknown) => {
    recordAdminRetryDelay(client, error)
    const key = requestContractErrorKey(error)
    toast.error(key ? t(key) : t('error'), { id: 'personal-request' })
  }
  const preview = useMutation({
    retry: false,
    mutationFn: async () => {
      if (group) {
        const result = await groupRequestCheck(groupBody)
        const data = result.data
        return {
          fingerprint,
          preview: null,
          ready:
            !!data &&
            !data.tooFewLines &&
            !data.tooManyLines &&
            !data.termRefusal &&
            data.lines.length === members.length &&
            data.lines.every((item) => item.ok)
        }
      }
      const result = await accessRequestPreview({
        planId: body.planId,
        ...(switchFromAssignmentId ? { switchFromAssignmentId } : {}),
        ...(months == null ? {} : { termMonths: months })
      })
      return { fingerprint, ready: result.data?.preview.canSubmit === true, preview: result.data?.preview }
    },
    onError: feedback
  })
  const mutation = useMutation({
    retry: false,
    mutationFn: () => (group ? groupRequestSubmit(groupBody) : accessRequestSubmit(body)),
    onSuccess: async (response) => {
      await client.invalidateQueries({ queryKey: getMeAccessRequestListQueryOptions().queryKey })
      if (!response.data?.request.id) {
        setUncertain(true)
        await client
          .fetchQuery({ ...getMeAccessRequestListQueryOptions({ page: 1, pageSize: 100 }), retry: false, staleTime: 0 })
          .catch(() => undefined)
        toast.error(t('ticket.unknown'), { id: 'personal-request' })
        return
      }
      toast.success(t('saved'), { id: 'personal-request' })
      onCreated(response.data.request.id)
    },
    onError: async (error) => {
      if (axios.isAxiosError(error) && (!error.response || error.response.status >= 500)) {
        setUncertain(true)
        await client
          .fetchQuery({ ...getMeAccessRequestListQueryOptions({ page: 1, pageSize: 100 }), retry: false, staleTime: 0 })
          .catch(() => undefined)
      }
      preview.reset()
      feedback(error)
      if (
        axios.isAxiosError(error) &&
        ['ACCESS_REQUEST.HOLDS_OTHER_PLAN', 'ACCESS_REQUEST.SWITCH_SOURCE_INVALID'].includes(
          error.response?.data?.error?.code
        )
      )
        preview.mutate()
    },
    onSettled: () => {
      lock.current = false
      onBusyChange(false)
    }
  })
  const pending = mutation.isPending || preview.isPending
  const blocked = disabled || pending || uncertain || retrySeconds > 0
  const valid =
    !!plan &&
    detail.isSuccess &&
    !detail.isFetching &&
    detail.data?.data?.canSubmit === true &&
    (!group || isGroupPlan(detail.data.data)) &&
    !!reason.trim() &&
    (!group || (members.length >= 2 && members.length <= 10))
  const checked = !preview.isError && preview.data?.fingerprint === fingerprint && preview.data.ready
  return (
    <form
      ref={formRef}
      className='space-y-5'
      onChangeCapture={onDirty}
      onSubmit={(event) => {
        event.preventDefault()
        if (!blocked && valid && checked && !lock.current) {
          lock.current = true
          onBusyChange(true)
          mutation.mutate()
        }
      }}
    >
      <fieldset disabled={blocked} className='space-y-5'>
        <div className='grid gap-4 sm:grid-cols-2'>
          <TicketApplicationPicker
            paidOnly={false}
            value={application}
            disabled={blocked}
            onChange={(value) => {
              onDirty()
              setApplication(value)
              setPlan(null)
              setSwitchFromAssignmentId('')
              preview.reset()
            }}
          />
          <TicketPlanPicker
            group={group}
            paidOnly={false}
            key={application?.id ?? ''}
            applicationId={application?.id ?? ''}
            value={plan}
            disabled={blocked}
            invalid={false}
            onChange={(value) => {
              onDirty()
              setPlan(value)
              setSwitchFromAssignmentId('')
              setMonths(undefined)
              preview.reset()
            }}
          />
        </div>
        {group && (
          <PersonalGroupMembers
            value={members}
            onChange={(items) => {
              onDirty()
              setMembers(items)
            }}
            disabled={blocked}
          />
        )}
        {!group && (
          <PlanSwitchSourcePicker
            plans={preview.data?.preview?.otherPlansHeld ?? []}
            value={switchFromAssignmentId}
            disabled={blocked}
            onChange={(assignmentId) => {
              onDirty()
              setSwitchFromAssignmentId(assignmentId)
            }}
          />
        )}
        <label className='grid gap-2 text-sm font-medium'>
          <span className="after:ml-1 after:text-danger after:content-['*']">{t('ticket.reason')}</span>
          <textarea
            required
            maxLength={1000}
            className={ticketInputClass}
            placeholder={t('ticket.reasonPlaceholder')}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <TermMonthsField
          key={plan?.id ?? ''}
          subject={plan?.provisioningType}
          onChange={setMonths}
          inputClassName={ticketInputClass}
        />
        {detail.isError && (
          <p role='status' className='text-sm'>
            {t('ticket.loadError')}
          </p>
        )}
        <div className='flex flex-wrap justify-end gap-3'>
          <button
            type='button'
            className={ticketButtonClass}
            disabled={!valid || blocked}
            onClick={() => {
              if (!formRef.current?.reportValidity()) return
              onBusyChange(true)
              preview.mutate(undefined, { onSettled: () => onBusyChange(false) })
            }}
          >
            {t('ticket.preview')}
          </button>
          <button
            type='submit'
            className={ticketPrimaryClass}
            disabled={!valid || !checked || blocked}
            aria-busy={mutation.isPending}
          >
            {t('ticket.single.submit')}
            {retrySeconds > 0 && <span className='font-mono tabular-nums'>{retrySeconds}</span>}
          </button>
        </div>
        {preview.data && (
          <p role='status' className='text-sm'>
            {t(
              checked
                ? 'ticket.checked'
                : preview.data.preview?.limits?.refusal === 'HOLDS_OTHER_PLAN'
                  ? 'planSwitch.holdsOther'
                  : preview.data.preview?.limits?.refusal === 'OTHER_PLAN_REQUEST_OPEN'
                    ? 'planSwitch.openRequest'
                    : switchFromAssignmentId && preview.data.fingerprint === fingerprint
                      ? 'planSwitch.sourceUnavailable'
                      : 'ticket.checkBlocked'
            )}
          </p>
        )}
      </fieldset>
      <PlanSwitchConflict requestId={planSwitchConflictId(mutation.error)} onOpenRequest={onOpenRequest} />
      {uncertain && (
        <div role='status' className='space-y-2 text-sm'>
          <p>{t('ticket.unknown')}</p>
          <button type='button' className={ticketButtonClass} onClick={onReview}>
            {t('ticket.single.review')}
          </button>
        </div>
      )}
    </form>
  )
}
