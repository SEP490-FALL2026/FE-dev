import { useSubscriptionGet } from '~/shared/api/generated/operations/subscriptions'
import { useLicenseLotGet } from '~/shared/api/generated/operations/license-lots'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePurchaseInvoiceGet } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-get'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { itButtonClass } from '../../shared/components/it-form'
import { DocumentDetail } from './document-detail'
import { InvoiceEntry } from './invoice-entry'
import { InvoiceDecisionDetails } from './invoice-decision-details'
import { InvoiceExchangeDetails } from './invoice-exchange-details'
import { InvoiceSavedFields } from './invoice-saved-fields'
import { InvoiceSavedLinks } from './invoice-saved-links'
import { InvoiceSourceDetail } from './invoice-source-detail'

export function InvoiceDetail({
  id,
  onBack,
  onSubmitted,
  onOpenInvoice
}: {
  id: string
  onBack: () => void
  onSubmitted: (id: string) => void
  onOpenInvoice?: (id: string) => void
}) {
  const { t: translate } = useTranslation('itInvoices')
  const query = usePurchaseInvoiceGet(id)
  const me = useMeGet()
  const invoice = query.data?.data
  const subscription = useSubscriptionGet(invoice?.subscriptionId ?? '', {
    query: { enabled: invoice?.linkKind === 'SUBSCRIPTION' && !!invoice.subscriptionId }
  })
  const lot = useLicenseLotGet(invoice?.licenseLotId ?? '', {
    query: { enabled: invoice?.linkKind === 'LICENSE_LOT' && !!invoice.licenseLotId }
  })
  const responsibleId =
    invoice?.linkKind === 'REQUEST'
      ? invoice.submittedBy.employeeId
      : invoice?.linkKind === 'LICENSE_LOT'
        ? lot.data?.data?.purpose === 'REQUEST'
          ? invoice.submittedBy.employeeId
          : lot.data?.data?.responsibleItAdminEmployeeId
        : subscription.data?.data?.responsibleItAdminEmployeeId
  const [documentId, setDocumentId] = useState('')
  const [resubmitting, setResubmitting] = useState(false)
  const [sourceOpen, setSourceOpen] = useState(false)
  const canResubmit =
    invoice?.state === 'RETURNED' &&
    !invoice.resubmittedAsId &&
    !!responsibleId &&
    me.data?.data?.employee.id === responsibleId &&
    !subscription.isFetching &&
    !lot.isFetching
  const subscriptionLineIds =
    invoice && 'subscriptionLineIds' in invoice && Array.isArray(invoice.subscriptionLineIds)
      ? invoice.subscriptionLineIds.filter((item): item is string => typeof item === 'string')
      : []
  if (resubmitting && invoice)
    return (
      <InvoiceEntry
        resubmissionId={invoice.id}
        previousInvoice={invoice}
        link={
          invoice.linkKind === 'REQUEST'
            ? { requestId: invoice.requestId ?? undefined, provisioningTaskId: invoice.provisioningTaskId ?? undefined }
            : invoice.linkKind === 'LICENSE_LOT'
              ? { licenseLotId: invoice.licenseLotId ?? undefined }
              : {
                  subscriptionId: invoice.subscriptionId ?? undefined,
                  ...(invoice.seatPurchaseId ? { seatPurchaseId: invoice.seatPurchaseId } : {}),
                  ...(!invoice.seatPurchaseId && subscriptionLineIds.length ? { subscriptionLineIds } : {})
                }
        }
        month={invoice.servicePeriodMonth}
        onBack={() => setResubmitting(false)}
        onSubmitted={(nextId) => {
          setResubmitting(false)
          onSubmitted(nextId)
        }}
      />
    )
  if (sourceOpen && invoice) return <InvoiceSourceDetail invoice={invoice} onBack={() => setSourceOpen(false)} />
  if (documentId)
    return (
      <section className='space-y-5'>
        <button type='button' className={itButtonClass} onClick={() => setDocumentId('')}>
          {translate('back')}
        </button>
        <DocumentDetail id={documentId} />
      </section>
    )
  return (
    <section className='space-y-5'>
      <button type='button' className={itButtonClass} onClick={onBack}>
        {translate('back')}
      </button>
      <ItQueryState query={query}>
        {invoice ? (
          <>
            <h1 className='text-2xl font-semibold'>{invoice.vendorInvoiceNumber}</h1>
            <p>{translate(`states.${invoice.state}`, { defaultValue: translate('unavailable') })}</p>
            <InvoiceSavedFields invoice={invoice} />
            <InvoiceSavedLinks
              invoice={invoice}
              onOpenSource={() => setSourceOpen(true)}
              onOpenInvoice={onOpenInvoice ?? onSubmitted}
            />
            <p>{translate(`matches.${invoice.matchResult}`, { defaultValue: translate('unavailable') })}</p>
            {invoice.flags.map((flag) => (
              <p key={flag} className='text-sm text-warning-ink'>
                {translate(`flags.${flag}`, { defaultValue: translate('unavailable') })}
              </p>
            ))}
            {invoice.exchange && <InvoiceExchangeDetails exchange={invoice.exchange} />}
            <InvoiceDecisionDetails invoice={invoice} />
            <section className='space-y-2'>
              <h2 className='font-semibold'>{translate('uploaded')}</h2>
              {invoice.documents.map((document) => (
                <button
                  key={document.documentId}
                  type='button'
                  className={itButtonClass}
                  onClick={() => setDocumentId(document.documentId)}
                >
                  {translate('document')} {document.position}
                </button>
              ))}
            </section>
            {canResubmit && (
              <button
                type='button'
                className={itButtonClass}
                disabled={query.isFetching}
                onClick={() => setResubmitting(true)}
              >
                {translate('resubmit')}
              </button>
            )}
          </>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
    </section>
  )
}
