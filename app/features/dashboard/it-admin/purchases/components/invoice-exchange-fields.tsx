import { useTranslation } from 'react-i18next'
import { useExchangeRateList } from '~/shared/api/generated/operations/exchange-rates/exchange-rate-list'
import { ItDateInput, ItField, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { useItFormat } from '../../shared/hooks/use-it-format'
import { invoiceRateWindowStart, latestInvoiceRate } from '../invoice-exchange'
import type { InvoiceDraft, InvoiceFieldErrors } from '../invoice-draft'

export function InvoiceExchangeFields({
  draft,
  fieldErrors,
  disabled,
  onChange
}: {
  draft: InvoiceDraft
  fieldErrors: InvoiceFieldErrors
  disabled: boolean
  onChange: (patch: Partial<InvoiceDraft>, calculate?: boolean) => void
}) {
  const { t } = useTranslation('itInvoices')
  const { formatDate } = useItFormat()
  const from = invoiceRateWindowStart(draft.issuedOn)
  const query = useExchangeRateList(
    { currency: draft.currency, from, to: draft.issuedOn, pageSize: 20 },
    { query: { enabled: !!from } }
  )
  const latest = latestInvoiceRate(query.data?.data?.items ?? [], draft.currency, draft.issuedOn)
  return (
    <section className='space-y-3 rounded-lg border border-border p-4'>
      <h2 className='font-semibold'>{t('exchange.title')}</h2>
      <p className='text-sm text-muted-foreground'>{t('exchange.hint')}</p>
      {latest && (
        <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
          <p className='font-mono tabular-nums'>
            {t('exchange.tableRate', {
              rate: latest.rate,
              date: formatDate(latest.rateDate),
              source: t(`exchange.tableSources.${latest.source}`)
            })}
          </p>
          <button
            type='button'
            className={itButtonClass}
            disabled={disabled}
            onClick={() => onChange({ rate: latest.rate, rateDate: latest.rateDate, source: 'RATE_TABLE' }, true)}
          >
            {t('exchange.useTableRate')}
          </button>
        </div>
      )}
      {from && !latest && (
        <p className='text-sm text-muted-foreground'>
          {t(query.isFetching ? 'pending' : query.isError ? 'exchange.tableError' : 'exchange.noTableRate')}
        </p>
      )}
      <div className='grid gap-4 sm:grid-cols-2'>
        <ItField label={t('exchange.rate')} error={fieldErrors.rate}>
          <input
            name='rate'
            className={itInputClass}
            disabled={disabled}
            inputMode='decimal'
            maxLength={18}
            value={draft.rate}
            onChange={(event) => onChange({ rate: event.target.value.replace(',', '.'), source: 'MANUAL' }, true)}
          />
        </ItField>
        <ItField label={t('exchange.rateDate')} error={fieldErrors.rateDate}>
          <ItDateInput
            name='rateDate'
            className={itInputClass}
            disabled={disabled}
            value={draft.rateDate}
            onChange={(event) => onChange({ rateDate: event.target.value, source: 'MANUAL' })}
          />
        </ItField>
        <ItField label={t('exchange.netOriginal')} error={fieldErrors.netOriginal}>
          <input
            name='netOriginal'
            className={itInputClass}
            disabled={disabled}
            inputMode='decimal'
            maxLength={32}
            value={draft.netOriginal}
            onChange={(event) => onChange({ netOriginal: event.target.value.replace(',', '.') }, true)}
          />
        </ItField>
        <ItField label={t('exchange.cardFeeBp')} error={fieldErrors.cardFeeBp}>
          <input
            type='number'
            name='cardFeeBp'
            className={itInputClass}
            disabled={disabled}
            min={0}
            max={500}
            value={draft.cardFeeBp}
            onChange={(event) => onChange({ cardFeeBp: event.target.value }, true)}
          />
        </ItField>
      </div>
      {(draft.rate || draft.rateDate || draft.netOriginal) && (
        <p className='text-sm text-muted-foreground'>
          {t('exchange.sourceValue', { source: t(`exchange.sources.${draft.source}`) })}
        </p>
      )}
      {(draft.rate || draft.rateDate || draft.netOriginal) && (
        <button
          type='button'
          className={itButtonClass}
          disabled={disabled}
          onClick={() => onChange({ rate: '', rateDate: '', netOriginal: '', cardFeeBp: '0', source: 'RATE_TABLE' })}
        >
          {t('exchange.clear')}
        </button>
      )}
    </section>
  )
}
