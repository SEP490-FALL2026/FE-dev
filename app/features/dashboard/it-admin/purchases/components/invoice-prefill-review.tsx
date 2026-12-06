import { AlertTriangle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { InvoiceReadingResponseDtoDataReadingPrefill } from '~/shared/api/generated/model/purchase-invoice-readings'
import { prefillLabels } from '../invoice-prefill'

export function InvoicePrefillReview({
  prefill,
  isOcr,
  truncated
}: {
  prefill: InvoiceReadingResponseDtoDataReadingPrefill
  isOcr: boolean
  truncated?: boolean
}) {
  const { t } = useTranslation('itInvoices')
  const available = t('unavailable')
  return (
    <section className='space-y-3 text-xs'>
      {isOcr && (
        <p
          role='status'
          className='flex items-center gap-2 rounded-md bg-warning/10 p-2.5 font-medium text-warning-ink'
        >
          <AlertTriangle aria-hidden='true' className='size-4 shrink-0' strokeWidth={1.5} />
          {t('aiReading.ocrBanner')}
        </p>
      )}
      <p role='status' className='font-medium'>
        {t(prefill ? 'aiReading.reviewHint' : 'aiReading.noFields')}
      </p>
      {truncated && <p className='text-warning-ink'>{t('aiReading.truncated')}</p>}
      {prefill && (
        <>
          <ul className='space-y-1'>
            {(
              Object.entries(prefillLabels) as [
                keyof typeof prefillLabels,
                (typeof prefillLabels)[keyof typeof prefillLabels]
              ][]
            ).map(([field, label]) => {
              const cell = prefill.cells[field]
              const missing = prefill.missing.includes(field)
              if (!missing && cell?.review !== 'CHECK') return null
              return (
                <li
                  key={field}
                  className={`rounded-md px-2 py-1.5 ${missing ? 'bg-danger/10 text-danger-ink' : 'bg-warning/10 text-warning-ink'}`}
                >
                  <span className='font-medium'>
                    {t(missing ? 'aiReading.missingField' : 'aiReading.checkField', { field: t(label) })}
                  </span>
                  {!!cell?.reasons.length && (
                    <span className='block'>
                      {cell.reasons.map((reason) => t(`aiReading.reasons.${reason}`)).join(' · ')}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
          {!!prefill.layout.length && (
            <p className='text-muted-foreground'>
              {t('aiReading.layoutLabel', {
                layout: prefill.layout.map((layout) => t(`aiReading.layouts.${layout}`)).join(', ')
              })}
            </p>
          )}
          {prefill.warnings.map((warning) => (
            <p key={warning} className='text-warning-ink'>
              {t(`aiReading.checks.${warning}`)}
            </p>
          ))}
          {!!prefill.lines.length && (
            <div className='overflow-x-auto rounded-md border border-border'>
              <table className='w-full text-left text-xs'>
                <caption className='px-2 py-2 text-left font-semibold'>{t('aiReading.linesTitle')}</caption>
                <thead className='bg-surface-subtle text-muted-foreground'>
                  <tr>
                    <th scope='col' className='px-2 py-1.5'>
                      {t('aiReading.lineKind')}
                    </th>
                    <th scope='col' className='px-2 py-1.5'>
                      {t('aiReading.lineDescription')}
                    </th>
                    <th scope='col' className='px-2 py-1.5 text-right'>
                      {t('aiReading.lineQuantity')}
                    </th>
                    <th scope='col' className='px-2 py-1.5 text-right'>
                      {t('aiReading.lineUnitPrice')}
                    </th>
                    <th scope='col' className='px-2 py-1.5 text-right'>
                      {t('aiReading.lineAmount')}
                    </th>
                    <th scope='col' className='px-2 py-1.5 text-right'>
                      {t('aiReading.linePeriod')}
                    </th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-border'>
                  {prefill.lines.map((line, index) => (
                    <tr key={index}>
                      <td className='px-2 py-1.5'>
                        {t(`aiReading.kinds.${line.kind}`)}
                        {line.review === 'CHECK' && (
                          <span className='block text-warning-ink'>{t('aiReading.checkLabel')}</span>
                        )}
                      </td>
                      <td className='px-2 py-1.5'>
                        {line.description ?? available}
                        {line.subscriptionLineId && (
                          <span className='block break-all text-muted-foreground'>
                            {t('aiReading.lineSuggestion', { id: line.subscriptionLineId })}
                          </span>
                        )}
                      </td>
                      {[line.quantity, line.unitPrice, line.amount, line.servicePeriodMonth].map((value, column) => (
                        <td key={column} className='px-2 py-1.5 text-right font-mono tabular-nums'>
                          {value ?? available}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!!prefill.taxes.length && (
            <div className='space-y-1'>
              <h3 className='font-semibold'>{t('aiReading.taxesTitle')}</h3>
              <p className='text-warning-ink'>{t('aiReading.taxHint')}</p>
              <ul className='divide-y divide-border'>
                {prefill.taxes.map((tax, index) => (
                  <li key={index} className='flex flex-wrap justify-between gap-2 py-1.5'>
                    <span>
                      {tax.label ?? t('aiReading.taxLabel')}{' '}
                      {tax.ratePercent ? t('aiReading.taxPercent', { rate: tax.ratePercent }) : null}
                    </span>
                    <span className='font-mono tabular-nums'>
                      {t('aiReading.taxAmounts', { original: tax.amountOriginal, vnd: tax.amountVnd ?? available })}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  )
}
