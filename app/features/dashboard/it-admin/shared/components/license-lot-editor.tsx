import { ItChoiceSelect } from './it-choice-select'
import type { LicenseLotDetailResponseDtoData } from '~/shared/api/generated/model/license-lots'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLicenseLotUpdate } from '~/shared/api/generated/operations/license-lots'
import { MoneyInput } from '~/shared/ui/money-input'
import { ItField, ItFormDialog, itInputClass, itButtonClass } from './it-form'
import { ItQueryState } from './it-query-state'
import { useLotOptions } from '../hooks/use-lot-options'
import { useLicenseLotFeedback } from '../hooks/use-license-lot-feedback'
import { isValidMoneyAmount } from '~/shared/lib/money'

export function LicenseLotEditor({
  lot,
  vendorId,
  canEdit,
  onClose
}: {
  lot: NonNullable<LicenseLotDetailResponseDtoData>
  vendorId: string
  canEdit: boolean
  onClose: () => void
}) {
  const { t } = useTranslation('itInventory')
  const [amount, setAmount] = useState(lot.unitPrice.amount)
  const [note, setNote] = useState(lot.note ?? '')
  const [contractId, setContractId] = useState(lot.contract?.id ?? '')
  const [reason, setReason] = useState('')
  const [version, setVersion] = useState(lot.updatedAt)
  const { contracts } = useLotOptions(vendorId)
  const feedback = useLicenseLotFeedback(lot.id, onClose)
  const mutation = useLicenseLotUpdate({ mutation: { ...feedback, retry: false } })
  const priceLocked = lot.assigned > 0 || lot.invoiceActual !== null
  const contractChanged = contractId !== (lot.contract?.id ?? '')
  const needsReason = contractChanged && !!lot.contract
  const changed = version !== lot.updatedAt
  const dirty = contractChanged || note !== (lot.note ?? '') || (!priceLocked && amount !== lot.unitPrice.amount)
  const valid =
    canEdit &&
    !changed &&
    dirty &&
    (!needsReason || !!reason.trim()) &&
    (priceLocked || (/^\d+$/.test(amount) && isValidMoneyAmount(amount))) &&
    contracts.isSuccess &&
    !contracts.isFetching
  return (
    <ItFormDialog
      wide
      title={t('editLot')}
      pending={mutation.isPending}
      submitDisabled={!valid}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || mutation.isPending) return
        mutation.mutate({
          id: lot.id,
          data: {
            expectedUpdatedAt: version,
            ...(contractChanged
              ? { contractId: contractId || null, ...(needsReason ? { contractChangeReason: reason.trim() } : {}) }
              : {}),
            ...(note !== (lot.note ?? '') ? { note: note.trim() || null } : {}),
            ...(!priceLocked && amount !== lot.unitPrice.amount ? { unitPrice: { amount, currency: 'VND' } } : {})
          }
        })
      }}
    >
      {changed && (
        <div role='status'>
          <p>{t('remoteChanged')}</p>
          <button
            type='button'
            className={itButtonClass}
            onClick={() => {
              setAmount(lot.unitPrice.amount)
              setNote(lot.note ?? '')
              setContractId(lot.contract?.id ?? '')
              setReason('')
              setVersion(lot.updatedAt)
            }}
          >
            {t('reload')}
          </button>
        </div>
      )}
      <ItField label={t('unitPrice')} hint={priceLocked ? t('priceLocked') : undefined}>
        <MoneyInput
          disabled={priceLocked}
          value={amount}
          onValueChange={setAmount}
          inputMode='numeric'
          maxLength={13}
          className={itInputClass}
        />
      </ItField>
      <ItQueryState query={contracts}>
        <ItChoiceSelect
          label={t('contract')}
          value={contractId}
          options={[
            { value: '', label: t('noContract') },
            ...(contracts.data?.map((contract) => ({ value: contract.id, label: contract.name })) ?? [])
          ]}
          onChange={setContractId}
          clearable
        />
      </ItQueryState>
      {needsReason && (
        <ItField label={t('contractReason')}>
          <textarea
            required
            maxLength={2000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={itInputClass}
          />
        </ItField>
      )}
      <ItField label={t('note')}>
        <textarea maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} className={itInputClass} />
      </ItField>
    </ItFormDialog>
  )
}
