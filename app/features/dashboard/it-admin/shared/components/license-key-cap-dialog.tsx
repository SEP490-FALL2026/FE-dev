import { useItEvidenceUpload } from '../hooks/use-it-evidence-upload'
import { ItEvidenceUpload } from './it-evidence-upload'
import { getItEvidenceQueryKey } from './it-evidence-files'
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { KeyPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/license-keys'
import { licenseKeyUpdate } from '~/shared/api/generated/operations/license-keys/license-key-update'
import { getLicenseKeyListQueryKey } from '~/shared/api/generated/operations/license-keys/license-key-list'
import { getLicenseLotGetQueryKey, getLicenseLotListQueryKey } from '~/shared/api/generated/operations/license-lots'
import { getStockSummaryListQueryKey } from '~/shared/api/generated/operations/stock-summary/stock-summary-list'
import { getDeviceActivationListQueryKey } from '~/shared/api/generated/operations/devices/device-activation-list'
import { ItField, ItFormDialog, itInputClass } from './it-form'
import { useItMutationFeedback } from '../hooks/use-it-mutation-feedback'

export function LicenseKeyCapDialog({
  licenseKey,
  licenseLotId,
  onClose
}: {
  licenseKey: Pick<
    KeyPageResponseDtoDataItemsItem,
    'id' | 'masked' | 'maxActivations' | 'activationsUsed' | 'updatedAt'
  >
  licenseLotId?: string
  onClose: () => void
}) {
  const upload = useItEvidenceUpload('LICENSE_KEY_EVIDENCE')
  const { t: evidenceText } = useTranslation('itEvidence')
  const { t: translate } = useTranslation('itCatalog')
  const [maxActivations, setMaxActivations] = useState(String(licenseKey.maxActivations + 1))
  const [note, setNote] = useState('')
  const parsed = Number(maxActivations)
  const valid =
    Number.isInteger(parsed) && parsed > licenseKey.maxActivations && parsed <= 100000 && note.trim().length <= 500

  const feedback = useItMutationFeedback(
    [
      getLicenseKeyListQueryKey(),
      getItEvidenceQueryKey('LICENSE_KEY', licenseKey.id),
      getLicenseLotListQueryKey(),
      getStockSummaryListQueryKey(),
      getDeviceActivationListQueryKey(),
      ...(licenseLotId ? [getLicenseLotGetQueryKey(licenseLotId)] : [])
    ],
    onClose
  )

  const mutation = useMutation({
    retry: false,
    mutationFn: () =>
      licenseKeyUpdate(licenseKey.id, {
        evidenceDocumentIds: upload.ids,
        maxActivations: parsed,
        note: note.trim(),
        expectedUpdatedAt: licenseKey.updatedAt
      }),
    ...feedback,
    onError: async (error) => {
      upload.reject(error)
      await feedback.onError(error)
    }
  })

  return (
    <ItFormDialog
      title={translate('keyCap.title')}
      onClose={onClose}
      pending={mutation.isPending || upload.pending}
      submitLabel={translate('keyCap.submit')}
      submitDisabled={!valid || !upload.ready}
      onSubmit={(event) => {
        event.preventDefault()
        if (valid && upload.ready && !mutation.isPending) mutation.mutate()
      }}
    >
      <p className='break-all font-mono text-sm'>{licenseKey.masked}</p>
      <p className='text-sm text-muted-foreground'>
        {translate('keyCap.currentCap', { max: licenseKey.maxActivations, used: licenseKey.activationsUsed })}
      </p>
      <ItField
        label={translate('keyCap.newCap')}
        hint={translate('keyCap.newCapHint', { max: licenseKey.maxActivations })}
      >
        <input
          type='number'
          min={licenseKey.maxActivations + 1}
          max={100000}
          step={1}
          required
          className={itInputClass}
          value={maxActivations}
          onChange={(event) => setMaxActivations(event.target.value)}
        />
      </ItField>
      <ItField label={evidenceText('note')}>
        <textarea
          maxLength={500}
          className={itInputClass}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </ItField>
      <ItEvidenceUpload upload={upload} disabled={mutation.isPending} />
    </ItFormDialog>
  )
}
