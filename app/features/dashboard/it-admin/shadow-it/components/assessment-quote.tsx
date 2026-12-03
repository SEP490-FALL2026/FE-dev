import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AssessmentPatchDto } from '~/shared/api/generated/model/access-requests/assessmentPatchDto'
import { ItDateInput, ItField, itInputClass, itButtonClass } from '../../shared/components/it-form'
export function AssessmentQuote({
  quote,
  onChange
}: {
  quote: AssessmentPatchDto['quote']
  onChange: (quote: AssessmentPatchDto['quote']) => void
}) {
  const { t: translate } = useTranslation('itNewSoftware')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const [enabled, setEnabled] = useState(false)
  return (
    <div className='space-y-3'>
      <button
        className={itButtonClass}
        type='button'
        onClick={() => {
          setEnabled(true)
          onChange(quote ?? { unitPrice: { amount: '', currency: 'VND' }, billingCycle: 'MONTHLY', validFrom: '' })
        }}
      >
        {translate('quote.edit')}
      </button>
      {enabled && (
        <>
          <div className='grid gap-3 sm:grid-cols-2 [&>.it-form-field]:row-span-3 [&>.it-form-field]:grid-rows-subgrid'>
            {(['amount', 'currency', 'validFrom', 'validUntil'] as const).map((key) => (
              <ItField key={key} label={translate(`quote.${key}`)}>
                {key === 'validFrom' || key === 'validUntil' ? (
                  <ItDateInput
                    className={itInputClass}
                    required={key === 'validFrom'}
                    value={quote?.[key] ?? ''}
                    onChange={(event) => {
                      if (!quote) return
                      const value = event.target.value
                      onChange({ ...quote, [key]: value || null })
                    }}
                  />
                ) : (
                  <input
                    placeholder={translatePlaceholder(`quote.${key}`)}
                    className={itInputClass}
                    readOnly={key === 'currency'}
                    required={key === 'amount' || key === 'currency'}
                    type='text'
                    maxLength={key === 'amount' ? 40 : 3}
                    pattern={key === 'currency' ? '[A-Z]{3}' : undefined}
                    value={quote?.unitPrice[key] ?? ''}
                    onChange={(event) => {
                      if (!quote) return
                      const value = event.target.value
                      onChange({ ...quote, unitPrice: { ...quote.unitPrice, [key]: value } })
                    }}
                  />
                )}
              </ItField>
            ))}
          </div>
          <fieldset>
            <legend>{translate('quote.billingCycle')}</legend>
            <div className='flex flex-wrap gap-3'>
              {(['MONTHLY', 'ANNUAL'] as const).map((value) => (
                <label key={value} className='flex min-h-11 items-center gap-2'>
                  <input
                    type='radio'
                    name='billingCycle'
                    checked={quote?.billingCycle === value}
                    onChange={() => quote && onChange({ ...quote, billingCycle: value })}
                  />
                  {translate(`quote.${value}`)}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}
    </div>
  )
}
