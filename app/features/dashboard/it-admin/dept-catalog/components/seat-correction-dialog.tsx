import { useItEvidenceUpload } from '../../shared/hooks/use-it-evidence-upload'
import { ItEvidenceUpload } from '../../shared/components/it-evidence-upload'
import { ItDateInput } from '~/features/dashboard/it-admin/shared/components/it-date-input'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionLineSeatCorrection } from '~/shared/api/generated/operations/subscription-lines'
import type {
  SubscriptionResponseDtoData,
  SubscriptionResponseDtoDataLinesItem
} from '~/shared/api/generated/model/subscriptions'
import { ItField, ItFormDialog, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { useSubscriptionLineFeedback } from '../hooks/use-subscription-line-feedback'

export function SeatCorrectionDialog({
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
  const [version, setVersion] = useState(line.updatedAt)
  const [delta, setDelta] = useState('')
  const [effectiveOn, setEffectiveOn] = useState('')
  const [note, setNote] = useState('')
  const changed = version !== line.updatedAt
  const feedback = useSubscriptionLineFeedback(subscription.id, line.id, onClose)
  const mutation = useSubscriptionLineSeatCorrection({
    mutation: {
      ...feedback,
      retry: false,
      onError: async (error) => {
        upload.reject(error)
        await feedback.onError(error)
      }
    }
  })

  const parsedDelta = Number(delta.trim())
  const deltaValid =
    delta.trim() !== '' &&
    Number.isInteger(parsedDelta) &&
    parsedDelta !== 0 &&
    parsedDelta >= -10_000 &&
    parsedDelta <= 10_000
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(effectiveOn)
  const noteTrimmed = note.trim()
  const noteValid = noteTrimmed.length <= 500
  const valid =
    canEdit &&
    !changed &&
    !line.closedOn &&
    subscription.status === 'ACTIVE' &&
    Boolean(version) &&
    deltaValid &&
    dateValid &&
    noteValid

  return (
    <ItFormDialog
      title={translate('correction')}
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
            delta: parsedDelta,
            effectiveOn,
            note: noteTrimmed,
            expectedUpdatedAt: version
          }
        })
      }}
    >
      <p className='text-sm text-muted-foreground'>{line.plan.name}</p>
      <p className='text-sm text-muted-foreground'>{translate('correctionHint')}</p>
      {changed && (
        <div role='status' className='space-y-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm'>
          <p>{translate('remoteChanged')}</p>
          <button type='button' className={itButtonClass} onClick={() => setVersion(line.updatedAt)}>
            {translate('reload')}
          </button>
        </div>
      )}
      <ItField label={translate('delta')} required>
        <input
          name='correctionDelta'
          type='number'
          required
          min={-10_000}
          max={10_000}
          step={1}
          placeholder={translate('placeholders.delta')}
          value={delta}
          onChange={(event) => setDelta(event.target.value)}
          className={itInputClass}
        />
      </ItField>
      <ItField label={translate('effectiveOn')} required>
        <ItDateInput
          name='correctionEffectiveOn'
          required
          value={effectiveOn}
          onChange={(event) => setEffectiveOn(event.target.value)}
          className={itInputClass}
        />
      </ItField>
      <ItField label={evidenceText('note')}>
        <textarea
          name='correctionNote'
          rows={3}
          maxLength={500}
          placeholder={translate('placeholders.correctionNote')}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className={itInputClass}
        />
      </ItField>
      <ItEvidenceUpload upload={upload} disabled={mutation.isPending} />
    </ItFormDialog>
  )
}
