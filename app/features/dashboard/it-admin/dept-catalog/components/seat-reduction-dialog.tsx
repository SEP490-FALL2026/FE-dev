import { useItEvidenceUpload } from '../../shared/hooks/use-it-evidence-upload'
import { ItEvidenceUpload } from '../../shared/components/it-evidence-upload'
import { ItDateInput } from '~/features/dashboard/it-admin/shared/components/it-date-input'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionLineSeatReduction } from '~/shared/api/generated/operations/subscription-lines'
import type {
  SubscriptionResponseDtoData,
  SubscriptionResponseDtoDataLinesItem
} from '~/shared/api/generated/model/subscriptions'
import { useItFormat as useWorkspaceFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { ItField, ItFormDialog, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { ItQueryState } from '../../shared/components/it-query-state'
import { useSubscriptionLineFeedback } from '../hooks/use-subscription-line-feedback'
import { useSeatReductionLedger } from '../hooks/use-seat-reduction-ledger'

export function SeatReductionDialog({
  subscription,
  line,
  canEdit,
  onClose
}: {
  subscription: NonNullable<SubscriptionResponseDtoData>
  line: SubscriptionResponseDtoDataLinesItem
  canEdit: boolean
  onClose: () => void
}) {
  const upload = useItEvidenceUpload('SEAT_CHANGE_EVIDENCE')
  const { t: evidenceText } = useTranslation('itEvidence')
  const { t: translate } = useTranslation('itInventory')
  const { formatDate, formatNumber } = useWorkspaceFormat()
  const [version, setVersion] = useState(line.updatedAt)
  const [refundedSeatChangeId, setRefundedSeatChangeId] = useState('')
  const [quantity, setQuantity] = useState('')
  const [effectiveOn, setEffectiveOn] = useState('')
  const [note, setNote] = useState('')
  const changed = version !== line.updatedAt
  const ledgerQuery = useSeatReductionLedger(line.id)
  const feedback = useSubscriptionLineFeedback(subscription.id, line.id, onClose)
  const mutation = useSubscriptionLineSeatReduction({
    mutation: {
      ...feedback,
      retry: false,
      onError: async (error) => {
        upload.reject(error)
        await feedback.onError(error)
      }
    }
  })

  const ledgerReady = ledgerQuery.isSuccess && !ledgerQuery.isFetching
  const eligibleEntries = (ledgerQuery.data ?? []).filter((item) => item.delta > 0)
  const parsedQty = Number(quantity.trim())
  const qtyValid = quantity.trim() !== '' && Number.isInteger(parsedQty) && parsedQty >= 1 && parsedQty <= 10_000
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(effectiveOn)
  const noteTrimmed = note.trim()
  const noteValid = noteTrimmed.length <= 500
  const valid =
    canEdit &&
    !changed &&
    !line.closedOn &&
    subscription.status === 'ACTIVE' &&
    Boolean(version) &&
    ledgerReady &&
    eligibleEntries.some((item) => item.id === refundedSeatChangeId) &&
    qtyValid &&
    dateValid &&
    noteValid

  return (
    <ItFormDialog
      title={translate('reduction')}
      pending={mutation.isPending || upload.pending}
      submitDisabled={!valid || !upload.ready}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || !upload.ready || mutation.isPending) return
        mutation.mutate({
          id: line.id,
          data: {
            evidenceDocumentIds: upload.ids,
            refundedSeatChangeId,
            quantity: parsedQty,
            effectiveOn,
            note: noteTrimmed,
            expectedUpdatedAt: version
          }
        })
      }}
    >
      <p className='text-sm text-muted-foreground'>{line.plan.name}</p>
      {changed && (
        <div role='status' className='space-y-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm'>
          <p>{translate('remoteChanged')}</p>
          <button type='button' className={itButtonClass} onClick={() => setVersion(line.updatedAt)}>
            {translate('reload')}
          </button>
        </div>
      )}
      <ItQueryState query={{ ...ledgerQuery, isPending: ledgerQuery.isPending || ledgerQuery.isFetching }}>
        <ItField label={translate('refundedChange')} required>
          <select
            name='refundedSeatChangeId'
            required
            value={refundedSeatChangeId}
            onChange={(event) => setRefundedSeatChangeId(event.target.value)}
            className={itInputClass}
          >
            <option value=''>{translate('placeholders.refundedChange')}</option>
            {eligibleEntries.map((item) => (
              <option key={item.id} value={item.id}>
                {`${formatDate(item.effectiveOn)} · +${formatNumber(item.delta)} · ${translate(`reason.${item.reason}`)}${
                  item.seatPurchase ? ` (${item.seatPurchase.code})` : ''
                }`}
              </option>
            ))}
          </select>
        </ItField>
        {eligibleEntries.length === 0 && (
          <p role='status' className='text-xs text-muted-foreground'>
            {translate('noEligibleSeatChanges')}
          </p>
        )}
      </ItQueryState>
      <ItField label={translate('reductionQuantity')} required>
        <input
          name='reductionQuantity'
          type='number'
          required
          min={1}
          max={10_000}
          step={1}
          placeholder={translate('placeholders.reductionQuantity')}
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          className={itInputClass}
        />
      </ItField>
      <ItField label={translate('effectiveOn')} required>
        <ItDateInput
          name='reductionEffectiveOn'
          required
          value={effectiveOn}
          onChange={(event) => setEffectiveOn(event.target.value)}
          className={itInputClass}
        />
      </ItField>
      <ItField label={evidenceText('note')}>
        <textarea
          name='reductionNote'
          rows={3}
          maxLength={500}
          placeholder={translate('placeholders.reductionNote')}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className={itInputClass}
        />
      </ItField>
      <ItEvidenceUpload upload={upload} disabled={mutation.isPending} />
    </ItFormDialog>
  )
}
