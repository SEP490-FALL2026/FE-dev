import { useTranslation } from 'react-i18next'
import { useInvoiceDiscrepancyGet } from '~/shared/api/generated/operations/invoice-discrepancies/invoice-discrepancy-get'
import { formatMoney } from '~/shared/lib/money'
import { useItFormat } from '../../shared/hooks/use-it-format'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { itButtonClass } from '../../shared/components/it-form'

export function InvoiceDiscrepancyDetail({
  id,
  onBack,
  onOpenInvoice
}: {
  id: string
  onBack: () => void
  onOpenInvoice: (invoiceId: string) => void
}) {
  const { t: translate, i18n } = useTranslation('itInvoices')
  const { formatDateTime } = useItFormat()
  const query = useInvoiceDiscrepancyGet(id, { query: { retry: false } })
  const item = query.data?.data
  const unknown = translate('unavailable')
  return (
    <section className='space-y-4'>
      <button type='button' className={itButtonClass} onClick={onBack}>
        {translate('discrepancies.back')}
      </button>
      <ItQueryState query={query}>
        {item ? (
          <>
            <h2 className='break-words text-xl font-semibold tracking-tight [text-wrap:balance]'>
              {item.purchaseInvoice.vendorInvoiceNumber}
            </h2>
            <p className='text-sm text-muted-foreground'>{translate('discrepancies.readOnly')}</p>
            <p className='text-sm'>
              {translate(`discrepancies.states.${item.state}`)} · {item.purchaseInvoice.servicePeriodMonth}
            </p>
            <p className='text-sm'>
              {item.mismatches.map((mismatch) => translate(`discrepancies.mismatches.${mismatch}`)).join(', ')}
            </p>
            <div className='overflow-x-auto rounded-lg border border-border bg-surface'>
              <table className='w-full text-sm' aria-label={translate('discrepancies.comparison')}>
                <thead>
                  <tr className='border-b border-border'>
                    <th scope='col' className='p-3 text-left'>
                      {translate('discrepancies.field')}
                    </th>
                    <th scope='col' className='p-3 text-right'>
                      {translate('discrepancies.invoiceValue')}
                    </th>
                    <th scope='col' className='p-3 text-right'>
                      {translate('discrepancies.expectedValue')}
                    </th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-border'>
                  <tr>
                    <th scope='row' className='p-3 text-left font-medium'>
                      {translate('quantity')}
                    </th>
                    <td className='p-3 text-right font-mono tabular-nums'>{item.quantity.invoice}</td>
                    <td className='p-3 text-right font-mono tabular-nums'>{item.quantity.expected ?? unknown}</td>
                  </tr>
                  <tr>
                    <th scope='row' className='p-3 text-left font-medium'>
                      {translate('unitPrice')}
                    </th>
                    <td className='p-3 text-right font-mono tabular-nums'>
                      {formatMoney(item.unitPrice.invoice, i18n.language)}
                    </td>
                    <td className='p-3 text-right font-mono tabular-nums'>
                      {item.unitPrice.expected ? formatMoney(item.unitPrice.expected, i18n.language) : unknown}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            {item.closure && (
              <dl className='grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2'>
                <div>
                  <dt className='text-xs text-muted-foreground'>{translate('discrepancies.outcome')}</dt>
                  <dd className='mt-1 text-sm'>{translate(`discrepancies.outcomes.${item.closure.outcome}`)}</dd>
                </div>
                <div>
                  <dt className='text-xs text-muted-foreground'>{translate('discrepancies.closedAt')}</dt>
                  <dd className='mt-1 text-right font-mono text-sm tabular-nums'>
                    {formatDateTime(item.closure.closedAt)}
                  </dd>
                </div>
                <div>
                  <dt className='text-xs text-muted-foreground'>{translate('discrepancies.differenceAmount')}</dt>
                  <dd className='mt-1 text-right font-mono text-sm tabular-nums'>
                    {formatMoney(item.closure.differenceAmount, i18n.language)}
                  </dd>
                </div>
                <div className='sm:col-span-2'>
                  <dt className='text-xs text-muted-foreground'>{translate('discrepancies.reason')}</dt>
                  <dd className='mt-1 whitespace-pre-wrap break-words text-sm'>{item.closure.reason}</dd>
                </div>
              </dl>
            )}
            <button type='button' className={itButtonClass} onClick={() => onOpenInvoice(item.purchaseInvoice.id)}>
              {translate('discrepancies.originalInvoice')}
            </button>
          </>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
    </section>
  )
}
