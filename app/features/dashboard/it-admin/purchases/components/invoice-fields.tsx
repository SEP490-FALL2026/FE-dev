import { useTranslation } from 'react-i18next'
import { useCurrencyList } from '~/shared/api/generated/operations/currencies/currency-list'
import { MoneyInput } from '~/shared/ui/money-input'
import { AdminField } from '~/shared/ui/form-dialog'
import { SearchableSelect } from '~/shared/ui/searchable-select'
import { ItDateInput, ItField, ItMonthInput, itInputClass } from '../../shared/components/it-form'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { itMoneyPattern } from '../../shared/components/it-money-pattern'
import type { InvoiceDraft, InvoiceFieldErrors } from '../invoice-draft'
export function InvoiceFields({
  draft,
  onChange,
  disabled,
  fieldErrors
}: {
  draft: InvoiceDraft
  onChange: (patch: Partial<InvoiceDraft>) => void
  disabled: boolean
  fieldErrors: InvoiceFieldErrors
}) {
  const { t: translate, i18n } = useTranslation('itInvoices')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const currencies = useCurrencyList()
  return (
    <div className='grid gap-4 sm:grid-cols-2 [&>.it-form-field]:row-span-3 [&>.it-form-field]:grid-rows-subgrid [&>label]:row-span-3 [&>label]:grid-rows-subgrid'>
      {(
        [
          'number',
          'issuedOn',
          'month',
          'quantity',
          'unitPrice',
          'netAmount',
          'deductibleTax',
          'nonDeductibleTax'
        ] as const
      ).map((key) => {
        const required = key !== 'deductibleTax' && key !== 'nonDeductibleTax'
        if (key === 'unitPrice' && draft.currency !== 'VND') {
          return (
            <ItField key={key} label={translate(key)} hint={translate('hints.unitPrice')} error={fieldErrors[key]}>
              <input
                name={key}
                className={`${itInputClass} font-mono tabular-nums`}
                inputMode='decimal'
                maxLength={32}
                pattern='[0-9]+([.,][0-9]+)?'
                required
                disabled={disabled}
                value={draft.unitPrice}
                onChange={(event) => onChange({ unitPrice: event.target.value.replace(',', '.') })}
              />
            </ItField>
          )
        }
        if (key === 'unitPrice' || key === 'netAmount' || key === 'deductibleTax' || key === 'nonDeductibleTax') {
          return (
            <ItField key={key} label={translate(key)} hint={translate(`hints.${key}`)} error={fieldErrors[key]}>
              <MoneyInput
                name={key}
                placeholder={translatePlaceholder(`invoice.${key}`)}
                className={`${itInputClass} text-left font-mono tabular-nums`}
                inputMode={key === 'unitPrice' ? 'decimal' : 'numeric'}
                required={required}
                disabled={disabled}
                value={draft[key]}
                maxLength={key === 'unitPrice' ? 32 : 13}
                pattern={itMoneyPattern(i18n.resolvedLanguage, key === 'unitPrice')}
                onValueChange={(value) => onChange({ [key]: value })}
              />
            </ItField>
          )
        }
        if (key === 'issuedOn') {
          return (
            <ItField key={key} label={translate(key)} hint={translate(`hints.${key}`)} error={fieldErrors?.[key]}>
              <ItDateInput
                name={key}
                className={itInputClass}
                required={required}
                disabled={disabled}
                value={draft[key]}
                min='2000-01-01'
                onChange={(event) => onChange({ [key]: event.target.value })}
              />
            </ItField>
          )
        }
        if (key === 'month') {
          return (
            <ItField key={key} label={translate(key)} hint={translate(`hints.${key}`)} error={fieldErrors?.[key]}>
              <ItMonthInput
                name={key}
                className={itInputClass}
                required={required}
                disabled={disabled}
                value={draft[key]}
                onChange={(event) => onChange({ [key]: event.target.value })}
              />
            </ItField>
          )
        }
        const type = key === 'quantity' ? 'number' : 'text'
        return (
          <ItField key={key} label={translate(key)} hint={translate(`hints.${key}`)} error={fieldErrors?.[key]}>
            <input
              name={key}
              placeholder={translatePlaceholder(`invoice.${key}`)}
              className={itInputClass}
              type={type}
              required={required}
              disabled={disabled}
              value={draft[key]}
              min={key === 'quantity' ? 1 : undefined}
              max={key === 'quantity' ? 1000000 : undefined}
              step={key === 'quantity' ? 1 : undefined}
              maxLength={key === 'number' ? 64 : 32}
              onChange={(event) => onChange({ [key]: event.target.value })}
            />
          </ItField>
        )
      })}
      <AdminField
        label={translate('currency')}
        description={fieldErrors.currency ? undefined : translate('hints.currency')}
        error={fieldErrors.currency}
      >
        <SearchableSelect
          aria-label={translate('currency')}
          placeholder={translate('chooseCurrency')}
          required
          value={draft.currency}
          disabled={disabled}
          loading={currencies.isFetching}
          invalid={Boolean(fieldErrors.currency)}
          selectedLabel={draft.currency || undefined}
          onChange={(currency) => onChange({ currency })}
          options={[
            { value: 'VND', label: translate('vnd') },
            ...(currencies.data?.data?.items ?? [])
              .filter((item) => item.code !== 'VND')
              .map((item) => ({ value: item.code, label: item.code }))
          ]}
        />
      </AdminField>
      <ItChoiceSelect
        label={translate('paymentSource')}
        hint={translate('hints.paymentSource')}
        required
        value={draft.paymentSource}
        disabled={disabled}
        onChange={(paymentSource) => {
          if (paymentSource === 'COMPANY_CARD' || paymentSource === 'IT_ADVANCE') onChange({ paymentSource })
        }}
        options={(['COMPANY_CARD', 'IT_ADVANCE'] as const).map((value) => ({
          value,
          label: translate(`sources.${value}`)
        }))}
      />
    </div>
  )
}
