import { RenewalPeriodFields } from './renewal-period-fields'
import { readRenewalLines } from './renewal-line-fields'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionRenewalRecordOutcome } from '~/shared/api/generated/operations/subscription-renewals/subscription-renewal-record-outcome'
import { getSubscriptionRenewalListQueryKey } from '~/shared/api/generated/operations/subscription-renewals/subscription-renewal-list'
import { getSubscriptionRenewalGetQueryKey } from '~/shared/api/generated/operations/subscription-renewals/subscription-renewal-get'
import { getSubscriptionListQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-list'
import type {
  SubscriptionRenewalResponseDtoDataRenewal,
  SubscriptionRenewalOutcomeBodyDto
} from '~/shared/api/generated/model/subscription-renewals'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { RenewalOutcome } from '../enums/renewal-outcome'
import { isValidMoneyAmount } from '~/shared/lib/money'
import { useItEvidenceUpload } from '../../shared/hooks/use-it-evidence-upload'
import { ItEvidenceUpload } from '../../shared/components/it-evidence-upload'
import { getItEvidenceQueryKey } from '../../shared/components/it-evidence-files'

export function RenewalOutcomeDialog({
  renewal,
  onClose
}: {
  renewal: SubscriptionRenewalResponseDtoDataRenewal
  onClose: () => void
}) {
  const { t: translate } = useTranslation('itRenewals')
  const upload = useItEvidenceUpload('RENEWAL_EVIDENCE')
  const [outcome, setOutcome] = useState<RenewalOutcome>(RenewalOutcome.AS_DECIDED)
  const [confirmedPeriod, setConfirmedPeriod] = useState(false)
  const me = useMeGet()
  const responsible =
    !me.isFetching &&
    !me.isError &&
    me.data?.data?.roles?.includes('IT_ADMIN') === true &&
    !!me.data?.data?.employee.id &&
    me.data.data.employee.id === renewal.subscription.responsibleItAdmin?.employeeId
  const [note, setNote] = useState('')
  const needsEvidence = outcome === RenewalOutcome.VENDOR_REFUSED || outcome === RenewalOutcome.DIFFERENT
  const needsPeriod = outcome === RenewalOutcome.AS_DECIDED && renewal.decidedChoice !== 'CANCEL'
  const showPeriod = needsPeriod || (outcome === RenewalOutcome.DIFFERENT && confirmedPeriod)
  const feedback = useItMutationFeedback(
    [
      getSubscriptionRenewalListQueryKey(),
      getSubscriptionRenewalGetQueryKey(renewal.id),
      getItEvidenceQueryKey('SUBSCRIPTION_RENEWAL', renewal.id),
      getSubscriptionListQueryKey()
    ],
    onClose
  )
  const mutation = useSubscriptionRenewalRecordOutcome({
    mutation: {
      ...feedback,
      retry: false,
      onError: (error) => {
        upload.reject(error)
        return feedback.onError(error)
      }
    }
  })
  const cancellationBlocked =
    outcome === RenewalOutcome.AS_DECIDED && renewal.decidedChoice === 'CANCEL' && renewal.period.seatsInUse > 0
  return (
    <ItFormDialog
      page={showPeriod}
      title={translate('recordOutcome')}
      pending={mutation.isPending || (needsEvidence && upload.pending)}
      onClose={onClose}
      submitLabel={translate('recordOutcome')}
      submitDisabled={
        !responsible || renewal.state !== 'DECIDED' || cancellationBlocked || (needsEvidence && !upload.ready)
      }
      onSubmit={(event) => {
        event.preventDefault()
        if (
          !responsible ||
          mutation.isPending ||
          renewal.state !== 'DECIDED' ||
          cancellationBlocked ||
          (needsEvidence && !upload.ready)
        )
          return
        const form = new FormData(event.currentTarget)
        const text = (key: string) => String(form.get(key) ?? '').trim()
        const renewalLines = renewal.lines?.length ? readRenewalLines(form, renewal.lines) : undefined
        if (showPeriod && renewal.lines?.length && !renewalLines) return
        if (
          showPeriod &&
          !renewal.lines?.length &&
          (!/^\d+$/.test(text('amount')) || !isValidMoneyAmount(text('amount')))
        )
          return
        const nextPeriod: SubscriptionRenewalOutcomeBodyDto['nextPeriod'] = showPeriod
          ? {
              ...(renewal.lines?.length
                ? { lines: renewalLines! }
                : {
                    purchasedQuantity: Number(text('purchasedQuantity')),
                    unitPrice: { amount: text('amount'), currency: 'VND' }
                  }),
              billingCycle: text('billingCycle') as NonNullable<
                SubscriptionRenewalOutcomeBodyDto['nextPeriod']
              >['billingCycle'],
              startDate: text('startDate'),
              ...(text('endDate') ? { endDate: text('endDate') } : {}),
              ...(text('renewalDate') ? { renewalDate: text('renewalDate') } : {}),
              ...(text('noticeDeadline') ? { noticeDeadline: text('noticeDeadline') } : {}),
              ...(text('noticePeriodDays') ? { noticePeriodDays: Number(text('noticePeriodDays')) } : {}),
              autoRenew: form.has('autoRenew'),
              allowsMidTermReduction: form.has('allowsMidTermReduction')
            }
          : undefined
        mutation.mutate({
          id: renewal.id,
          data: {
            outcome,
            ...(needsEvidence ? { evidenceDocumentIds: upload.ids } : {}),
            ...(note.trim() ? { note: note.trim() } : {}),
            ...(nextPeriod ? { nextPeriod } : {})
          }
        })
      }}
    >
      <p className='text-sm text-muted-foreground'>{translate('outcomeHint')}</p>
      <ItChoiceSelect
        label={translate('outcome')}
        required
        value={outcome}
        options={Object.values(RenewalOutcome).map((value) => ({ value, label: translate(`values.${value}`) }))}
        onChange={(value) => {
          const next = Object.values(RenewalOutcome).find((item) => item === value)
          if (next) setOutcome(next)
        }}
      />
      {cancellationBlocked && (
        <p role='status' className='text-sm text-danger'>
          {translate('cancelBlocked', { count: renewal.period.seatsInUse })}
        </p>
      )}
      <ItField label={translate('outcomeNote')} hint={translate('fieldHints.outcomeNote')}>
        <textarea
          name='note'
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={2000}
          placeholder={translate('outcomeNotePlaceholder')}
          className={itInputClass}
        />
      </ItField>
      {needsEvidence && <ItEvidenceUpload upload={upload} disabled={mutation.isPending} />}
      {outcome === RenewalOutcome.DIFFERENT && (
        <label className='flex min-h-11 items-center gap-2 text-sm'>
          <input
            type='checkbox'
            checked={confirmedPeriod}
            onChange={(event) => setConfirmedPeriod(event.target.checked)}
          />
          {translate('confirmedPeriod')}
        </label>
      )}
      {showPeriod && (
        <RenewalPeriodFields
          quantity={renewal.decision?.quantity ?? 0}
          renewalOn={renewal.period.renewalDate ?? ''}
          annual={renewal.period.billingCycle === 'ANNUAL'}
          lines={renewal.lines}
        />
      )}
    </ItFormDialog>
  )
}
