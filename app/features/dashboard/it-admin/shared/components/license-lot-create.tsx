import { ItDateInput } from '~/features/dashboard/it-admin/shared/components/it-date-input'
import { ItChoiceSelect } from './it-choice-select'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlanGet } from '~/shared/api/generated/operations/plans/plan-get'
import { useApplicationGet } from '~/shared/api/generated/operations/applications/application-get'
import { useLicenseLotCreate } from '~/shared/api/generated/operations/license-lots'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { MoneyInput } from '~/shared/ui/money-input'
import { ItField, ItFormDialog, itInputClass } from './it-form'
import { ItQueryState } from './it-query-state'
import { useLotOptions } from '../hooks/use-lot-options'
import { useLicenseLotFeedback } from '../hooks/use-license-lot-feedback'
import { isValidMoneyAmount } from '~/shared/lib/money'

export function LicenseLotCreate({
  planId,
  requestId,
  canCreate = true,
  onClose,
  onCreated
}: {
  planId: string
  requestId?: string
  canCreate?: boolean
  onClose: () => void
  onCreated: (id: string) => void
}) {
  const { t } = useTranslation('itInventory')
  const me = useMeGet()
  const plan = usePlanGet(planId)
  const application = useApplicationGet(plan.data?.data?.applicationId ?? '', {
    query: { enabled: !!plan.data?.data?.applicationId }
  })
  const vendorId = application.data?.data?.vendor?.id ?? ''
  const hasConsole = plan.data?.data?.hasAdminConsole === true
  const { contracts, workspaces } = useLotOptions(vendorId, hasConsole)
  const [amount, setAmount] = useState('')
  const [workspaceId, setWorkspaceId] = useState('')
  const [contractId, setContractId] = useState('')
  const [purpose, setPurpose] = useState<'REQUEST' | 'STOCK' | 'REPLACEMENT'>(requestId ? 'REQUEST' : 'STOCK')
  const feedback = useLicenseLotFeedback()
  const mutation = useLicenseLotCreate({
    mutation: {
      ...feedback,
      retry: false,
      onSuccess: async (response) => {
        await feedback.onSuccess()
        if (response.data) onCreated(response.data.id)
      }
    }
  })
  const valid =
    canCreate &&
    !me.isError &&
    me.data?.data?.roles.includes('IT_ADMIN') === true &&
    plan.isSuccess &&
    !plan.isFetching &&
    plan.data?.data?.provisioningType === 'K4' &&
    plan.data.data.keyBinding !== 'DEVICE_BUNDLED' &&
    (purpose !== 'REQUEST' || (!!requestId && plan.data.data.keyBinding === 'ACCOUNT')) &&
    application.isSuccess &&
    !application.isFetching &&
    contracts.isSuccess &&
    !contracts.isFetching &&
    (!hasConsole || (workspaces.isSuccess && !workspaces.isFetching)) &&
    /^\d+$/.test(amount) &&
    isValidMoneyAmount(amount)
  return (
    <ItFormDialog
      wide
      title={t('createLot')}
      pending={mutation.isPending}
      submitDisabled={!valid}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || mutation.isPending) return
        const form = new FormData(event.currentTarget)
        const workspaceId = String(form.get('workspaceId') ?? '')
        const contractId = String(form.get('contractId') ?? '')
        const note = String(form.get('note') ?? '').trim()
        mutation.mutate({
          data: {
            planId,
            purchasedOn: String(form.get('purchasedOn') ?? ''),
            licenseCount: Number(form.get('licenseCount')),
            unitPrice: { amount, currency: 'VND' },
            purpose,
            ...(purpose === 'REQUEST' ? { requestId } : {}),
            ...(workspaceId ? { workspaceId } : {}),
            ...(contractId ? { contractId } : {}),
            ...(note ? { note } : {})
          }
        })
      }}
    >
      <ItQueryState query={plan}>
        <ItQueryState query={application}>{null}</ItQueryState>
      </ItQueryState>
      <div className='grid gap-4 sm:grid-cols-2'>
        <ItChoiceSelect
          label={t('purpose')}
          value={purpose}
          options={(requestId && plan.data?.data?.keyBinding === 'ACCOUNT'
            ? (['REQUEST'] as const)
            : (['STOCK', 'REPLACEMENT'] as const)
          ).map((value) => ({ value, label: t(`purposes.${value}`) }))}
          onChange={(value) => {
            if (value === 'REQUEST' || value === 'STOCK' || value === 'REPLACEMENT') setPurpose(value)
          }}
        />
        <ItField label={t('purchasedOn')}>
          <ItDateInput name='purchasedOn' required className={itInputClass} />
        </ItField>
        <ItField label={t('licenseCount')}>
          <input name='licenseCount' required type='number' min={1} max={10000} step={1} className={itInputClass} />
        </ItField>
        <ItField label={t('unitPrice')}>
          <MoneyInput
            required
            inputMode='numeric'
            maxLength={13}
            value={amount}
            onValueChange={setAmount}
            className={itInputClass}
          />
        </ItField>
        {hasConsole && (
          <ItQueryState query={workspaces}>
            <ItChoiceSelect
              label={t('workspaces')}
              name='workspaceId'
              value={workspaceId}
              required={(workspaces.data?.length ?? 0) > 1}
              options={[
                { value: '', label: t('all') },
                ...(workspaces.data?.map((item) => ({ value: item.id, label: item.name })) ?? [])
              ]}
              onChange={setWorkspaceId}
              clearable
            />
          </ItQueryState>
        )}
        <ItQueryState query={contracts}>
          <ItChoiceSelect
            label={t('contract')}
            name='contractId'
            value={contractId}
            options={[
              { value: '', label: t('noContract') },
              ...(contracts.data?.map((item) => ({ value: item.id, label: item.name })) ?? [])
            ]}
            onChange={setContractId}
            clearable
          />
        </ItQueryState>
      </div>
      <ItField label={t('note')}>
        <textarea name='note' maxLength={2000} className={itInputClass} />
      </ItField>
    </ItFormDialog>
  )
}
