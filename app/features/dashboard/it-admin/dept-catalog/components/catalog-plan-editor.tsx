import { useCatalogEditorSnapshot } from '../hooks/use-catalog-editor-snapshot'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MoneyInput } from '~/shared/ui/money-input'
import { itMoneyPattern } from '../../shared/components/it-money-pattern'
import { usePlanGet } from '~/shared/api/generated/operations/plans/plan-get'
import { usePlanUpdate } from '~/shared/api/generated/operations/plans/plan-update'
import { getPlanListQueryKey } from '~/shared/api/generated/operations/plans/plan-list'
import { DeclarePlanBodyDtoControlLevel } from '~/shared/api/generated/model/plans/declarePlanBodyDtoControlLevel'
import { UpdatePlanBodyDtoKeyBinding } from '~/shared/api/generated/model/plans/updatePlanBodyDtoKeyBinding'
import type { PlanDetailResponseDtoData } from '~/shared/api/generated/model/plans'
import { ItQueryState } from '../../shared/components/it-query-state'
import { ItField, ItFormDialog, itInputClass, itButtonClass } from '../../shared/components/it-form'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { isOptionalMoneyAmount } from '~/shared/lib/money'
export function CatalogPlanEditor({ id, onClose }: { id: string; onClose: () => void }) {
  const query = usePlanGet(id, { query: { staleTime: 0, refetchOnMount: 'always' } })
  const editor = useCatalogEditorSnapshot(query)
  return (
    <ItQueryState
      query={
        editor.snapshot
          ? { ...query, isPending: false, isError: false }
          : { ...query, isPending: query.isPending || query.isFetching }
      }
    >
      {editor.snapshot && (
        <PlanFields
          key={editor.version}
          plan={editor.snapshot}
          onClose={onClose}
          queryKey={query.queryKey}
          blocked={editor.blocked}
          onDirty={editor.markDirty}
          changed={editor.changed || query.isError}
          onReload={() => {
            if (query.isError) void query.refetch()
            else editor.reload()
          }}
        />
      )}
    </ItQueryState>
  )
}
function PlanFields({
  plan,
  onClose,
  queryKey,
  blocked,
  onDirty,
  changed,
  onReload
}: {
  plan: NonNullable<PlanDetailResponseDtoData>
  onClose: () => void
  queryKey: readonly unknown[]
  blocked: boolean
  onDirty: () => void
  changed: boolean
  onReload: () => void
}) {
  const { t: translate, i18n } = useTranslation('itCatalog')
  const [dataLoss, setDataLoss] = useState(plan.dataLossOnRemoval)
  const [referencePrice, setReferencePrice] = useState(plan.referencePrice?.amount ?? '')
  const [keyBinding, setKeyBinding] = useState<UpdatePlanBodyDtoKeyBinding>(
    (plan.keyBinding as UpdatePlanBodyDtoKeyBinding | null) ?? UpdatePlanBodyDtoKeyBinding.ACCOUNT
  )
  const [commitment, setCommitment] = useState(
    plan.referenceCommitmentMonths ? String(plan.referenceCommitmentMonths) : ''
  )
  const pricePattern = itMoneyPattern(i18n.resolvedLanguage)
  const isLegacyK3 = String(plan.provisioningType) === 'K3'
  const isBundled = plan.provisioningType === 'K4' && keyBinding === 'DEVICE_BUNDLED'
  const feedback = useItMutationFeedback([getPlanListQueryKey(), queryKey], onClose)
  const update = usePlanUpdate({ mutation: feedback })
  return (
    <ItFormDialog
      wide
      title={translate('editPlan')}
      pending={update.isPending}
      submitDisabled={blocked || isLegacyK3}
      submitLabel={translate('save')}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (blocked || isLegacyK3 || update.isPending) return
        const values = new FormData(event.currentTarget)
        const controlLevel = Object.values(DeclarePlanBodyDtoControlLevel).find(
          (value) => value === values.get('controlLevel')
        )
        const name = String(values.get('name') ?? '').trim()
        const referenceAmount = String(values.get('referencePrice') ?? '').trim()
        if (!name || !isOptionalMoneyAmount(referenceAmount)) return
        const initialCommitment = plan.referenceCommitmentMonths ? String(plan.referenceCommitmentMonths) : ''
        update.mutate({
          id: plan.id,
          data: {
            name,
            dataLossOnRemoval: dataLoss,
            revocationNote: String(values.get('note') ?? '').trim() || null,
            ...(plan.provisioningType === 'K4' && keyBinding !== (plan.keyBinding ?? 'ACCOUNT') ? { keyBinding } : {}),
            ...(plan.provisioningType !== 'K5' && !isBundled && referenceAmount !== (plan.referencePrice?.amount ?? '')
              ? { referencePrice: referenceAmount ? { amount: referenceAmount, currency: 'VND' } : null }
              : {}),
            ...((plan.provisioningType === 'K1' || plan.provisioningType === 'K2') && commitment !== initialCommitment
              ? { referenceCommitmentMonths: commitment ? (Number(commitment) as 1 | 12) : null }
              : {}),
            ...(plan.provisioningType !== 'K5' ? { controlLevel } : {})
          }
        })
      }}
    >
      {isLegacyK3 && (
        <p
          role='status'
          className='rounded-md border border-border bg-surface-subtle p-3 text-sm text-muted-foreground'
        >
          {translate('legacyK3ReadOnly')}
        </p>
      )}
      {changed && (
        <div className='space-y-2'>
          <p role='status'>{translate('remoteChanged')}</p>
          <button type='button' className={itButtonClass} onClick={onReload}>
            {translate('reloadLatest')}
          </button>
        </div>
      )}
      <fieldset disabled={isLegacyK3} className='contents' onChange={onDirty}>
        <ItField label={translate('planName')} hint={translate('help.planName')}>
          <input
            placeholder={translate('placeholders.plan')}
            name='name'
            required
            maxLength={1000}
            className={itInputClass}
            defaultValue={plan.name}
          />
        </ItField>
        <p className='text-sm text-muted-foreground'>
          {translate(`enums.${plan.provisioningType}`, { defaultValue: translate('unknown') })}
        </p>
        {plan.provisioningType === 'K4' && (
          <ItField label={translate('keyBinding')} hint={translate('keyBindingHint')}>
            <select
              name='keyBinding'
              className={itInputClass}
              value={keyBinding}
              onChange={(event) => setKeyBinding(event.target.value as UpdatePlanBodyDtoKeyBinding)}
            >
              {Object.values(UpdatePlanBodyDtoKeyBinding).map((value) => (
                <option key={value} value={value}>
                  {translate(`keyBindingValues.${value}`)}
                </option>
              ))}
            </select>
          </ItField>
        )}
        {plan.provisioningType !== 'K5' && !isBundled && (
          <>
            <input type='hidden' name='referencePrice' value={referencePrice} />
            <ItField
              label={translate('referencePrice')}
              hint={translate(plan.provisioningType === 'K4' ? 'referencePriceKeyHint' : 'referencePriceSeatHint')}
            >
              <MoneyInput
                pattern={pricePattern}
                maxLength={40}
                value={referencePrice}
                onValueChange={setReferencePrice}
                className={itInputClass}
              />
            </ItField>
          </>
        )}
        {(plan.provisioningType === 'K1' || plan.provisioningType === 'K2') && (
          <ItField label={translate('referenceCommitmentMonths')} hint={translate('referenceCommitmentHint')}>
            <select
              name='referenceCommitmentMonths'
              className={itInputClass}
              value={commitment}
              onChange={(event) => setCommitment(event.target.value)}
            >
              <option value=''>{translate('referenceCommitmentValues.none')}</option>
              <option value='1'>{translate('referenceCommitmentValues.1')}</option>
              <option value='12'>{translate('referenceCommitmentValues.12')}</option>
            </select>
          </ItField>
        )}
        {plan.provisioningType !== 'K5' &&
          ([['controlLevel', DeclarePlanBodyDtoControlLevel, plan.controlLevel]] as const).map(
            ([key, options, initial]) => (
              <fieldset key={key}>
                <legend>{translate(key)}</legend>
                <p className='text-xs font-normal text-muted-foreground'>{translate(`help.${key}`)}</p>
                {Object.values(options).map((value) => (
                  <label key={value} className='flex min-h-11 items-center gap-2'>
                    <input type='radio' required name={key} value={value} defaultChecked={value === initial} />
                    {translate(`enums.${value}`, { defaultValue: translate('unknown') })}
                  </label>
                ))}
              </fieldset>
            )
          )}
        <label className='flex min-h-11 items-center gap-2'>
          <input type='checkbox' checked={dataLoss} onChange={(event) => setDataLoss(event.target.checked)} />
          {translate('dataLoss')}
        </label>
        <ItField label={translate('revocationNote')} hint={translate('help.revocationNote')}>
          <textarea
            placeholder={translate('placeholders.note')}
            name='note'
            required={dataLoss}
            maxLength={5000}
            defaultValue={plan.revocationNote ?? ''}
            className={itInputClass}
          />
        </ItField>
      </fieldset>
    </ItFormDialog>
  )
}
