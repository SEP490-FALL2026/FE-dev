import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MoneyInput } from '~/shared/ui/money-input'
import { itMoneyPattern } from '../../shared/components/it-money-pattern'
import { CreateApplicationBodyDtoPlanControlLevel } from '~/shared/api/generated/model/applications/createApplicationBodyDtoPlanControlLevel'
import { CreateApplicationBodyDtoPlanSharingPolicy } from '~/shared/api/generated/model/applications/createApplicationBodyDtoPlanSharingPolicy'
import { CreateApplicationBodyDtoPlanKeyBinding } from '~/shared/api/generated/model/applications/createApplicationBodyDtoPlanKeyBinding'
import type { CreateApplicationBodyDtoPlan } from '~/shared/api/generated/model/applications'
import { ItField, itInputClass } from '../../shared/components/it-form'
import { isOptionalMoneyAmount } from '~/shared/lib/money'

export function readPlanRules(values: FormData, provisioningType: CreateApplicationBodyDtoPlan['provisioningType']) {
  const controlLevel = Object.values(CreateApplicationBodyDtoPlanControlLevel).find(
    (value) => value === values.get('controlLevel')
  )
  const sharingPolicy = Object.values(CreateApplicationBodyDtoPlanSharingPolicy).find(
    (value) => value === values.get('sharingPolicy')
  )
  const keyBinding =
    provisioningType === 'K4'
      ? Object.values(CreateApplicationBodyDtoPlanKeyBinding).find((value) => value === values.get('keyBinding'))
      : undefined
  const rawCommitment = String(values.get('referenceCommitmentMonths') ?? '').trim()
  const referenceCommitmentMonths =
    (provisioningType === 'K1' || provisioningType === 'K2') && (rawCommitment === '1' || rawCommitment === '12')
      ? (Number(rawCommitment) as 1 | 12)
      : undefined
  const dataLossOnRemoval = values.has('dataLossOnRemoval')
  const revocationNote = String(values.get('revocationNote') ?? '').trim()
  const referenceAmount = String(values.get('referencePrice') ?? '').trim()
  const isBundled = provisioningType === 'K4' && keyBinding === 'DEVICE_BUNDLED'
  if (
    (provisioningType !== 'K5' && !controlLevel) ||
    (dataLossOnRemoval && !revocationNote) ||
    !isOptionalMoneyAmount(referenceAmount)
  )
    return null
  return {
    ...(provisioningType !== 'K5' && controlLevel ? { controlLevel } : {}),
    ...(sharingPolicy ? { sharingPolicy } : {}),
    ...(keyBinding ? { keyBinding } : {}),
    dataLossOnRemoval,
    ...(revocationNote ? { revocationNote } : {}),
    ...(provisioningType !== 'K5' && !isBundled && referenceAmount
      ? { referencePrice: { amount: referenceAmount, currency: 'VND' } }
      : {}),
    ...(referenceCommitmentMonths ? { referenceCommitmentMonths } : {}),
    ...(provisioningType === 'K4' && !isBundled ? { hasAdminConsole: values.has('hasAdminConsole') } : {})
  }
}

export function CatalogPlanRules({ provisioningType }: { provisioningType: string }) {
  const { t: translate, i18n } = useTranslation('itCatalog')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const [dataLoss, setDataLoss] = useState(false)
  const [referencePrice, setReferencePrice] = useState('')
  const [keyBinding, setKeyBinding] = useState<CreateApplicationBodyDtoPlanKeyBinding>(
    CreateApplicationBodyDtoPlanKeyBinding.ACCOUNT
  )
  const pricePattern = itMoneyPattern(i18n.resolvedLanguage)
  const isBundled = provisioningType === 'K4' && keyBinding === 'DEVICE_BUNDLED'
  return (
    <div className='space-y-4'>
      {provisioningType === 'K4' && (
        <ItField label={translate('keyBinding')} hint={translate('keyBindingHint')}>
          <select
            name='keyBinding'
            className={itInputClass}
            value={keyBinding}
            onChange={(event) => setKeyBinding(event.target.value as CreateApplicationBodyDtoPlanKeyBinding)}
          >
            {Object.values(CreateApplicationBodyDtoPlanKeyBinding).map((value) => (
              <option key={value} value={value}>
                {translate(`keyBindingValues.${value}`)}
              </option>
            ))}
          </select>
        </ItField>
      )}
      {provisioningType !== 'K5' && !isBundled && (
        <>
          <input type='hidden' name='referencePrice' value={referencePrice} />
          <ItField
            label={translate('referencePrice')}
            hint={translate(provisioningType === 'K4' ? 'referencePriceKeyHint' : 'referencePriceSeatHint')}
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
      {(provisioningType === 'K1' || provisioningType === 'K2') && (
        <ItField label={translate('referenceCommitmentMonths')} hint={translate('referenceCommitmentHint')}>
          <select name='referenceCommitmentMonths' className={itInputClass} defaultValue=''>
            <option value=''>{translate('referenceCommitmentValues.none')}</option>
            <option value='1'>{translate('referenceCommitmentValues.1')}</option>
            <option value='12'>{translate('referenceCommitmentValues.12')}</option>
          </select>
        </ItField>
      )}
      {provisioningType && provisioningType !== 'K5' && (
        <fieldset>
          <legend className='font-medium'>
            {translate('controlLevel')}{' '}
            <span aria-hidden='true' className='text-danger'>
              *
            </span>
          </legend>
          {Object.values(CreateApplicationBodyDtoPlanControlLevel).map((value) => (
            <label key={value} className='mr-4 inline-flex min-h-11 items-center gap-2'>
              <input type='radio' name='controlLevel' value={value} required />
              {translate(`planRules.control.${value}`)}
            </label>
          ))}
        </fieldset>
      )}
      <fieldset>
        <legend className='font-medium'>{translate('planRules.sharing')}</legend>
        {Object.values(CreateApplicationBodyDtoPlanSharingPolicy).map((value) => (
          <label key={value} className='mr-4 inline-flex min-h-11 items-center gap-2'>
            <input type='radio' name='sharingPolicy' value={value} />
            {translate(`planRules.sharingValues.${value}`)}
          </label>
        ))}
      </fieldset>
      {provisioningType === 'K4' && !isBundled && (
        <label className='flex min-h-11 items-center gap-2'>
          <input type='checkbox' name='hasAdminConsole' />
          {translate('planRules.adminConsole')}
        </label>
      )}
      <label className='flex min-h-11 items-center gap-2'>
        <input
          type='checkbox'
          name='dataLossOnRemoval'
          checked={dataLoss}
          onChange={(event) => setDataLoss(event.target.checked)}
        />
        {translate('planRules.dataLoss')}
      </label>
      {dataLoss && (
        <ItField label={translate('planRules.note')} hint={translate('help.revocationNote')}>
          <textarea
            placeholder={translatePlaceholder('revocationNote')}
            name='revocationNote'
            required
            maxLength={2000}
            className={itInputClass}
          />
        </ItField>
      )}
    </div>
  )
}
