import { organizationToday } from '~/shared/lib/organization-today'
import { readRenewalLines } from './renewal-line-fields'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { toast } from 'sonner'
import { useSubscriptionRenewalPropose } from '~/shared/api/generated/operations/subscription-renewals/subscription-renewal-propose'
import {
  getSubscriptionRenewalAdjustmentGetQueryKey,
  useSubscriptionRenewalAdjustmentGet
} from '~/shared/api/generated/operations/subscription-renewals/subscription-renewal-adjustment-get'
import { getSubscriptionRenewalListQueryKey } from '~/shared/api/generated/operations/subscription-renewals/subscription-renewal-list'
import type { SubscriptionRenewalProposeBodyDto } from '~/shared/api/generated/model/subscription-renewals'
import { useItFormat as useWorkspaceFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { ItQueryState } from '../../shared/components/it-query-state'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { RenewalChoice } from '../enums/renewal-choice'
import { AdjustmentOutcome as RenewalOutcome } from '../enums/renewal-outcome'
import { RenewalPeriodFields } from './renewal-period-fields'
import { isValidMoneyAmount } from '~/shared/lib/money'
import { useItEvidenceUpload } from '../../shared/hooks/use-it-evidence-upload'
import { ItEvidenceUpload } from '../../shared/components/it-evidence-upload'
import { getEvidenceFileListQueryKey } from '~/shared/api/generated/operations/evidence-files/evidence-file-list'
import { renewalProposalNeedsEvidence } from '../renewal-evidence'

export function RenewalProposalDialog({
  subscription,
  onClose,
  onOpenCase
}: {
  subscription: { id: string; applicationName: string; planName: string }
  onClose: () => void
  onOpenCase: (id: string) => void
}) {
  const { t: translate } = useTranslation('itRenewals')
  const upload = useItEvidenceUpload('RENEWAL_EVIDENCE')
  const { formatNumber, formatDate } = useWorkspaceFormat()
  const query = useSubscriptionRenewalAdjustmentGet({ subscriptionId: subscription.id }, { query: { staleTime: 0 } })
  const adjustment = query.data?.data?.adjustment
  const errorRenewalId = axios.isAxiosError<{ error?: { details?: { renewalId?: string } } }>(query.error)
    ? query.error.response?.data?.error?.details?.renewalId
    : undefined
  const existingId = adjustment?.recordedRenewalId ?? errorRenewalId
  const [selectedChoice, setChoice] = useState<RenewalChoice>()
  const suggestedChoice =
    adjustment?.suggestedChoice === RenewalChoice.CANCEL && !adjustment.canCancel
      ? undefined
      : adjustment?.suggestedChoice
  const choice = selectedChoice ?? suggestedChoice ?? undefined
  const today = organizationToday()
  const beforeAdjustment = !!adjustment && today < adjustment.adjustmentPointOn
  const readOnly = !adjustment?.callerIsResponsible || beforeAdjustment || !!existingId
  const [outcome, setOutcome] = useState<RenewalOutcome>(RenewalOutcome.AS_DECIDED)
  const [checking, setChecking] = useState(false)
  const submitting = useRef(false)
  const [note, setNote] = useState('')
  const [minimumHolder, setMinimumHolder] = useState('')
  const [outcomeNote, setOutcomeNote] = useState('')
  const [exported, setExported] = useState(false)
  const [transferred, setTransferred] = useState(false)
  const feedback = useItMutationFeedback(
    [
      getSubscriptionRenewalListQueryKey(),
      getEvidenceFileListQueryKey(),
      getSubscriptionRenewalAdjustmentGetQueryKey({ subscriptionId: subscription.id })
    ],
    onClose
  )
  const mutation = useSubscriptionRenewalPropose({
    mutation: {
      ...feedback,
      retry: false,
      onError: (error) => {
        upload.reject(error)
        return feedback.onError(error)
      }
    }
  })
  const needsEvidence = renewalProposalNeedsEvidence(adjustment, choice, outcome, today)
  const cancel = choice === RenewalChoice.CANCEL && outcome === RenewalOutcome.AS_DECIDED
  const needsPeriod =
    !!choice &&
    !cancel &&
    !(
      choice !== RenewalChoice.CANCEL &&
      outcome === RenewalOutcome.VENDOR_REFUSED &&
      adjustment?.commitment === 'MONTHLY'
    )
  const invalid =
    !adjustment ||
    !adjustment.callerIsResponsible ||
    beforeAdjustment ||
    !choice ||
    !!adjustment.recordedRenewalId ||
    (choice === RenewalChoice.CANCEL && !adjustment.canCancel) ||
    (choice !== RenewalChoice.CANCEL &&
      adjustment.shortfall > 0 &&
      !adjustment.lines.some((line) => line.subscriptionLineId === minimumHolder)) ||
    (needsEvidence && !upload.ready) ||
    (cancel && (!exported || !transferred))
  return (
    <ItFormDialog
      page
      title={translate(readOnly ? 'propose' : 'recordOutcome')}
      hideSubmit={readOnly}
      cancelLabel={readOnly ? translate('back') : undefined}
      pending={checking || mutation.isPending || (needsEvidence && upload.pending)}
      submitLabel={translate('recordOutcome')}
      onClose={onClose}
      submitDisabled={invalid || query.isFetching || query.isError}
      onSubmit={async (event) => {
        event.preventDefault()
        if (invalid || submitting.current || !adjustment || !choice) return
        const form = new FormData(event.currentTarget)
        const text = (key: string) => String(form.get(key) ?? '').trim()
        submitting.current = true
        setChecking(true)
        try {
          const refreshed = await query.refetch()
          const fresh = refreshed.data?.data?.adjustment
          if (refreshed.isError || !fresh) return
          if (JSON.stringify(fresh) !== JSON.stringify(adjustment)) {
            toast.info(translate('adjustmentChanged'))
            return
          }
          const renewalLines = fresh.lines?.length ? readRenewalLines(form, fresh.lines) : undefined
          if (needsPeriod && fresh.lines?.length && !renewalLines) return
          if (
            needsPeriod &&
            !fresh.lines?.length &&
            (!/^\d+$/.test(text('amount')) || !isValidMoneyAmount(text('amount')))
          )
            return
          const data: SubscriptionRenewalProposeBodyDto = {
            subscriptionId: subscription.id,
            choice,
            outcome,
            ...(needsEvidence ? { evidenceDocumentIds: upload.ids } : {}),
            ...(choice !== RenewalChoice.CANCEL
              ? fresh.lines?.length
                ? {
                    lines: renewalLines!.map(({ subscriptionLineId, quantity }) => ({
                      subscriptionLineId,
                      quantity
                    }))
                  }
                : { proposedQuantity: fresh.target }
              : {}),
            ...(note.trim() ? { note: note.trim() } : {}),
            ...(choice !== RenewalChoice.CANCEL && fresh.shortfall > 0
              ? { minimumTotalHolderLineId: minimumHolder, ...(note.trim() ? { minimumTotalNote: note.trim() } : {}) }
              : {}),
            ...(outcomeNote.trim() ? { outcomeNote: outcomeNote.trim() } : {}),
            ...(cancel ? { closure: { dataExported: true, adminsTransferred: true } } : {}),
            ...(needsPeriod
              ? {
                  nextPeriod: {
                    ...(fresh.lines?.length
                      ? { lines: renewalLines! }
                      : {
                          purchasedQuantity: Number(text('purchasedQuantity')),
                          unitPrice: { amount: text('amount'), currency: 'VND' }
                        }),
                    billingCycle: text('billingCycle') as NonNullable<
                      SubscriptionRenewalProposeBodyDto['nextPeriod']
                    >['billingCycle'],
                    startDate: text('startDate'),
                    ...(text('endDate') ? { endDate: text('endDate') } : {}),
                    ...(text('renewalDate') ? { renewalDate: text('renewalDate') } : {}),
                    ...(text('noticeDeadline') ? { noticeDeadline: text('noticeDeadline') } : {}),
                    ...(text('noticePeriodDays') ? { noticePeriodDays: Number(text('noticePeriodDays')) } : {}),
                    autoRenew: form.has('autoRenew'),
                    allowsMidTermReduction: form.has('allowsMidTermReduction')
                  }
                }
              : {})
          }
          await mutation.mutateAsync({ data }).catch(() => undefined)
        } finally {
          submitting.current = false
          setChecking(false)
        }
      }}
    >
      <p className='font-medium'>
        {subscription.applicationName} <span aria-hidden>·</span> {subscription.planName}
      </p>
      {existingId && (
        <button
          type='button'
          className='min-h-11 text-left text-primary-ink hover:underline'
          onClick={() => onOpenCase(existingId)}
        >
          {translate('details')}
        </button>
      )}
      <ItQueryState query={query}>
        {adjustment && (
          <>
            {!readOnly && <p className='text-sm text-muted-foreground'>{translate('proposalHint')}</p>}
            {beforeAdjustment && (
              <p
                role='status'
                className='rounded-md border border-border bg-surface-subtle p-3 text-sm text-muted-foreground'
              >
                {translate('opensOn', { date: formatDate(adjustment.adjustmentPointOn) })}
              </p>
            )}
            {!adjustment.callerIsResponsible && (
              <p role='status' className='text-sm text-warning'>
                {translate('recordingForResponsible')}
              </p>
            )}
            <dl className='grid gap-4 rounded-lg border border-border bg-surface-subtle p-4 sm:grid-cols-3'>
              {Object.entries({
                target: adjustment.target,
                totalNeeded: adjustment.seatsNeeded.total,
                heldPastRenewal: adjustment.seatsNeeded.heldPastRenewal,
                pendingContinuations: adjustment.seatsNeeded.pendingContinuations,
                approvedAwaitingGrant: adjustment.seatsNeeded.approvedAwaitingGrant,
                activeSeatsToday: adjustment.activeSeatsToday,
                openRequests: adjustment.openRequests
              }).map(([key, value]) => (
                <div key={key}>
                  <dt className='text-xs text-muted-foreground'>{translate(key as 'target')}</dt>
                  <dd className='mt-1 font-mono tabular-nums'>{formatNumber(value)}</dd>
                </div>
              ))}
              {(['adjustmentPointOn', 'renewalOn'] as const).map((key) => (
                <div key={key}>
                  <dt className='text-xs text-muted-foreground'>{translate(key)}</dt>
                  <dd className='mt-1 font-mono text-sm tabular-nums'>{formatDate(adjustment[key])}</dd>
                </div>
              ))}
            </dl>
            <p className='text-sm'>
              {translate('emergencySeats')}:{' '}
              {typeof adjustment.seatsNeeded.emergencySeats === 'number'
                ? formatNumber(adjustment.seatsNeeded.emergencySeats)
                : translate('emergencySeatsUnavailable')}
            </p>
            <p className='text-xs text-muted-foreground'>{translate('emergencySeatsIncluded')}</p>
            {adjustment.lines.map((line) => (
              <p key={line.subscriptionLineId} className='text-sm'>
                {line.plan.name} · {translate('emergencySeats')}:{' '}
                {typeof line.emergencySeats === 'number'
                  ? formatNumber(line.emergencySeats)
                  : translate('emergencySeatsUnavailable')}
              </p>
            ))}
            {adjustment.recordedRenewalId && <p role='status'>{translate('alreadyRecorded')}</p>}
            {!readOnly && (
              <>
                <fieldset className='grid gap-2 sm:grid-cols-2'>
                  <legend className='mb-2 text-sm font-medium'>{translate('choice')}</legend>
                  {Object.values(RenewalChoice).map((value) => (
                    <label
                      key={value}
                      className='flex min-h-11 items-center gap-2 rounded-md border border-border p-3 text-sm'
                    >
                      <input
                        type='radio'
                        name='choice'
                        checked={choice === value}
                        disabled={value === RenewalChoice.CANCEL && !adjustment.canCancel}
                        onChange={() => setChoice(value)}
                      />
                      {translate(`values.${value}`)}
                    </label>
                  ))}
                </fieldset>
                {!adjustment.canCancel && (
                  <p className='text-sm text-muted-foreground'>{translate('cancellationRequirements')}</p>
                )}
                {adjustment.shortfall > 0 && choice !== RenewalChoice.CANCEL && (
                  <ItChoiceSelect
                    label={translate('minimumHolder', { count: adjustment.shortfall })}
                    required
                    value={minimumHolder}
                    options={adjustment.lines.map((line) => ({
                      value: line.subscriptionLineId,
                      label: line.plan.name
                    }))}
                    onChange={setMinimumHolder}
                  />
                )}
                <ItField
                  label={translate('note')}
                  hint={adjustment.shortfall > 0 ? translate('minimumEvidenceHint') : undefined}
                >
                  <textarea
                    placeholder={translate('notePlaceholder')}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    maxLength={2000}
                    className={itInputClass}
                  />
                </ItField>
                <ItChoiceSelect
                  label={translate('outcome')}
                  value={outcome}
                  options={Object.values(RenewalOutcome).map((value) => ({
                    value,
                    label: translate(`values.${value}`)
                  }))}
                  onChange={(value) => {
                    const next = Object.values(RenewalOutcome).find((item) => item === value)
                    if (next) setOutcome(next)
                  }}
                />
                <ItField label={translate('outcomeNote')}>
                  <textarea
                    placeholder={translate('outcomeNotePlaceholder')}
                    value={outcomeNote}
                    onChange={(event) => setOutcomeNote(event.target.value)}
                    maxLength={2000}
                    className={itInputClass}
                  />
                </ItField>
                {needsEvidence && <ItEvidenceUpload upload={upload} disabled={checking || mutation.isPending} />}
                {cancel && (
                  <fieldset className='space-y-2'>
                    <label className='flex min-h-11 items-center gap-2 text-sm'>
                      <input
                        type='checkbox'
                        checked={exported}
                        onChange={(event) => setExported(event.target.checked)}
                      />
                      {translate('dataExported')}
                    </label>
                    <label className='flex min-h-11 items-center gap-2 text-sm'>
                      <input
                        type='checkbox'
                        checked={transferred}
                        onChange={(event) => setTransferred(event.target.checked)}
                      />
                      {translate('adminsTransferred')}
                    </label>
                  </fieldset>
                )}
                {needsPeriod && (
                  <RenewalPeriodFields
                    key={adjustment.renewalOn}
                    lines={adjustment.lines}
                    quantity={adjustment.target}
                    renewalOn={adjustment.renewalOn}
                    annual={adjustment.commitment === 'ANNUAL'}
                  />
                )}
              </>
            )}
          </>
        )}
      </ItQueryState>
    </ItFormDialog>
  )
}
