import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { formatMoney } from '~/shared/lib/money'
import type {
  PurchaseInvoicePreviewResponseDtoData,
  PurchaseInvoicePreviewBodyDto
} from '~/shared/api/generated/model/purchase-invoices'
import { InvoiceExchangeDetails } from './invoice-exchange-details'

export function InvoicePreview({
  preview,
  body,
  documents
}: {
  preview: NonNullable<PurchaseInvoicePreviewResponseDtoData>
  body: PurchaseInvoicePreviewBodyDto
  documents: { id: string; name: string }[]
}) {
  const { t: translate, i18n } = useTranslation('itInvoices')
  const titleId = useId()
  const vnd = (amount: string) => formatMoney({ amount, currency: 'VND' }, i18n.language)
  const enteredFields = [
    ['number', body.vendorInvoiceNumber],
    ['issuedOn', body.issuedOn],
    ['month', body.servicePeriodMonth],
    ['quantity', body.quantity],
    ['unitPrice', formatMoney(body.unitPriceOriginal, i18n.language)],
    ['currency', body.unitPriceOriginal.currency],
    ['netAmount', vnd(body.netAmount.amount)],
    ['deductibleTax', vnd(body.deductibleTax?.amount ?? '0')],
    ['nonDeductibleTax', vnd(body.nonDeductibleTax?.amount ?? '0')],
    ['paymentSource', translate(`sources.${body.paymentSource}`)]
  ] as const
  return (
    <section aria-labelledby={titleId} className='space-y-4 rounded-lg border border-border p-4'>
      <h2 id={titleId} className='font-semibold'>
        {translate('previewTitle')}
      </h2>
      <p className='text-sm text-muted-foreground'>{translate('previewHint')}</p>
      <dl className='grid gap-3 text-sm sm:grid-cols-2'>
        {enteredFields.map(([field, value]) => (
          <div key={field} className='min-w-0'>
            <dt className='text-muted-foreground'>{translate(field)}</dt>
            <dd className='break-words font-mono tabular-nums'>{value}</dd>
          </div>
        ))}
      </dl>
      <div className='space-y-1 text-sm'>
        <h3 className='font-medium'>{translate('uploaded')}</h3>
        <ul className='space-y-1'>
          {documents.map((document) => (
            <li key={document.id} className='break-words'>
              {document.name}
            </li>
          ))}
        </ul>
      </div>
      {body.exchange && <InvoiceExchangeDetails exchange={body.exchange} />}
      <h3 className='font-medium'>{translate('previewAssessment')}</h3>
      <p>
        {translate(`labels.${preview.label}`, { defaultValue: translate('unavailable') })} ·{' '}
        {preview.servicePeriodMonth}
      </p>
      {(preview.label === 'NEW_PURCHASE' || preview.label === 'PERIOD') && preview.periodIndex != null && (
        <p className='text-sm'>
          {preview.periodCount == null
            ? translate('saved.periodOpen', { index: preview.periodIndex })
            : translate('periodPosition', { index: preview.periodIndex, total: preview.periodCount })}
        </p>
      )}
      <dl className='grid gap-3 text-sm sm:grid-cols-2'>
        <div>
          <dt className='text-muted-foreground'>{translate('chargedCostCenter')}</dt>
          <dd className='break-words font-mono tabular-nums'>
            {preview.chargedCostCenter?.id ?? translate('unallocated')}
          </dd>
        </div>
        {preview.commitment && (
          <div>
            <dt className='text-muted-foreground'>{translate('saved.commitment')}</dt>
            <dd className='break-words font-mono tabular-nums'>{preview.commitment.id}</dd>
          </div>
        )}
        <div>
          <dt className='text-muted-foreground'>{translate('commitmentRemaining')}</dt>
          <dd className='font-mono tabular-nums'>
            {preview.commitment ? formatMoney(preview.commitment.remaining, i18n.language) : translate('unavailable')}
          </dd>
        </div>
      </dl>
      <p>{translate(`matches.${preview.matchResult}`, { defaultValue: translate('unavailable') })}</p>
      {preview.flags.map((flag) => (
        <p key={flag} className='text-sm text-warning-ink'>
          {translate(`flags.${flag}`, { defaultValue: translate('unavailable') })}
        </p>
      ))}
    </section>
  )
}
