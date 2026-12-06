import { useTranslation } from 'react-i18next'
import type { PurchaseInvoiceResponseDtoData } from '~/shared/api/generated/model/purchase-invoices'
import { itButtonClass } from '../../shared/components/it-form'

export function InvoiceSavedLinks({
  invoice,
  onOpenSource,
  onOpenInvoice
}: {
  invoice: NonNullable<PurchaseInvoiceResponseDtoData>
  onOpenSource: () => void
  onOpenInvoice: (id: string) => void
}) {
  const { t } = useTranslation('itInvoices')
  const sourceId =
    invoice.linkKind === 'REQUEST'
      ? invoice.requestId
      : invoice.linkKind === 'LICENSE_LOT'
        ? invoice.licenseLotId
        : invoice.subscriptionId
  return (
    <>
      {sourceId && (
        <section className='space-y-3 rounded-lg border border-border p-4'>
          <h2 className='font-semibold'>{t('link')}</h2>
          <p className='truncate text-right font-mono text-sm tabular-nums' title={sourceId}>
            {sourceId}
          </p>
          {invoice.seatPurchaseId && (
            <dl className='flex min-w-0 flex-wrap justify-between gap-2 text-sm'>
              <dt>{t('seatPurchase')}</dt>
              <dd className='truncate text-right font-mono tabular-nums' title={invoice.seatPurchaseId}>
                {invoice.seatPurchaseId}
              </dd>
            </dl>
          )}
          <button type='button' className={itButtonClass} onClick={onOpenSource}>
            {t(`saved.openSource.${invoice.linkKind}`)}
          </button>
        </section>
      )}
      {(invoice.resubmissionOfId || invoice.resubmittedAsId) && (
        <nav className='flex flex-wrap gap-3' aria-label={t('saved.submissionChain')}>
          {invoice.resubmissionOfId && (
            <button type='button' className={itButtonClass} onClick={() => onOpenInvoice(invoice.resubmissionOfId!)}>
              {t('saved.previousSubmission')}
            </button>
          )}
          {invoice.resubmittedAsId && (
            <button type='button' className={itButtonClass} onClick={() => onOpenInvoice(invoice.resubmittedAsId!)}>
              {t('saved.nextSubmission')}
            </button>
          )}
        </nav>
      )}
    </>
  )
}
