import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type {
  PurchaseInvoiceResponseDtoData,
  PurchaseInvoiceSubmitBodyDtoLink
} from '~/shared/api/generated/model/purchase-invoices'
import { ItFormDialog, itButtonClass } from '../../shared/components/it-form'
import { ItQueryState } from '../../shared/components/it-query-state'
import { useInvoiceResponsibility } from '../hooks/use-invoice-responsibility'
import { useInvoiceEntry } from '../hooks/use-invoice-entry'
import { InvoiceSubscriptionLink } from './invoice-subscription-link'
import { InvoiceFields } from './invoice-fields'
import { InvoiceExchangeFields } from './invoice-exchange-fields'
import { InvoiceDocumentUpload } from './invoice-document-upload'
import { InvoiceAiReading } from './invoice-ai-reading'
import { InvoicePreview } from './invoice-preview'

export function InvoiceEntry({
  link,
  month = '',
  resubmissionId,
  previousInvoice,
  onBack,
  onSubmitted
}: {
  link: PurchaseInvoiceSubmitBodyDtoLink
  month?: string
  resubmissionId?: string
  previousInvoice?: PurchaseInvoiceResponseDtoData
  onBack: () => void
  onSubmitted: (id: string) => void
}) {
  const { t } = useTranslation('itInvoices')
  const [documents, setDocuments] = useState<{ id: string; name: string }[]>([])
  const [uploading, setUploading] = useState(true)
  const [uploadPending, setUploadPending] = useState(false)
  const formContainer = useRef<HTMLDivElement>(null)
  const invoice = useInvoiceEntry({
    link,
    month,
    resubmissionId,
    previousInvoice,
    documentIds: documents.map(({ id }) => id),
    onSubmitted
  })
  const access = useInvoiceResponsibility(invoice.invoiceLink)
  const needsSubscriptionLink = Boolean(link.subscriptionId && !resubmissionId)
  const [linkReady, setLinkReady] = useState(!needsSubscriptionLink)
  const pending = invoice.pending || uploadPending
  const disabled = pending || invoice.uncertain
  const ready = access.canSubmit && !invoice.denied && linkReady && documents.length > 0 && !disabled && !uploading

  return (
    <div
      ref={formContainer}
      onBlurCapture={(event) => {
        const control = event.target as HTMLInputElement
        if (control.name && control.validity && !control.validity.valid)
          invoice.markNativeError(control.name, control.getAttribute('aria-label') ?? '')
      }}
      onInvalidCapture={(event) => {
        const control = event.target as HTMLInputElement
        if (control.name) invoice.markNativeError(control.name, control.getAttribute('aria-label') ?? '')
      }}
    >
      <ItFormDialog
        page
        title={t(resubmissionId ? 'resubmit' : 'submit')}
        onClose={onBack}
        pending={pending}
        submitLabel={t('confirm')}
        submitDisabled={!ready || !invoice.preview || !invoice.valid}
        onSubmit={(event) => {
          event.preventDefault()
          if (ready) invoice.submit()
        }}
      >
        <p className='text-sm text-muted-foreground'>{t('sourceHint')}</p>
        <ItQueryState query={access.me}>{null}</ItQueryState>
        {(link.requestId || access.lot.data?.data?.purpose === 'REQUEST') && (
          <ItQueryState query={access.request}>{null}</ItQueryState>
        )}
        {(link.subscriptionId || link.licenseLotId) && (
          <ItQueryState query={link.subscriptionId ? access.subscription : access.lot}>{null}</ItQueryState>
        )}
        {((access.ready && !access.canSubmit) || invoice.denied) && (
          <p role='status' className='break-words text-sm text-muted-foreground'>
            {t('responsibleHint', { id: access.responsibleId ?? t('unavailable') })}
          </p>
        )}
        {needsSubscriptionLink && (
          <InvoiceSubscriptionLink
            link={invoice.invoiceLink}
            onReady={setLinkReady}
            disabled={disabled}
            onChange={invoice.changeLink}
          />
        )}
        <InvoiceFields
          draft={invoice.draft}
          disabled={disabled}
          fieldErrors={invoice.fieldErrors}
          onChange={invoice.edit}
        />
        {invoice.draft.currency && invoice.draft.currency !== 'VND' && (
          <InvoiceExchangeFields
            draft={invoice.draft}
            disabled={disabled}
            fieldErrors={invoice.fieldErrors}
            onChange={invoice.edit}
          />
        )}
        {uploading && documents.length < 20 && (
          <InvoiceDocumentUpload
            key={documents.length}
            onPendingChange={setUploadPending}
            onUploaded={(id, name) => {
              setDocuments((previous) => [...previous, { id, name }])
              setUploading(false)
            }}
          />
        )}
        {uploading && documents.length > 0 && (
          <button type='button' className={itButtonClass} disabled={disabled} onClick={() => setUploading(false)}>
            {t('stopAdding')}
          </button>
        )}
        {documents.length > 0 && (
          <section className='space-y-2'>
            <h2 className='font-medium'>{t('uploaded')}</h2>
            {documents.map((document) => (
              <div key={document.id} className='flex flex-wrap items-center justify-between gap-2 text-sm'>
                <p className='min-w-0 flex-1 break-words'>{document.name}</p>
                <button
                  type='button'
                  className={itButtonClass}
                  disabled={disabled}
                  onClick={() => {
                    if (documents.length === 1) setUploading(true)
                    setDocuments((previous) => previous.filter((item) => item.id !== document.id))
                  }}
                >
                  {t('remove', { name: document.name })}
                </button>
              </div>
            ))}
            {documents.length < 20 && !uploading && (
              <button type='button' className={itButtonClass} disabled={disabled} onClick={() => setUploading(true)}>
                {t('upload')}
              </button>
            )}
            <InvoiceAiReading
              documents={documents}
              link={invoice.invoiceLink}
              disabled={disabled}
              onApply={invoice.applyPrefill}
            />
          </section>
        )}
        <button
          type='button'
          className={itButtonClass}
          disabled={!ready}
          aria-busy={invoice.previewPending}
          onClick={() => {
            const form = formContainer.current?.querySelector('form')
            const errors = invoice.validate()
            const firstError = Object.keys(errors)[0]
            const invalid = firstError
              ? (form?.querySelector<HTMLElement>(`[name="${firstError}"]`) ??
                form?.querySelector<HTMLElement>('[aria-invalid="true"]'))
              : form?.querySelector<HTMLInputElement>('input:invalid, select:invalid, textarea:invalid')
            if (firstError || !form?.reportValidity()) {
              invalid?.focus()
              invalid?.scrollIntoView?.({ block: 'center', behavior: 'auto' })
              if (!firstError) {
                const field = invalid?.getAttribute('aria-label')
                toast.error(field ? t('validation.nativeField', { field }) : t('validation.checkFields'), {
                  id: 'it-invoice-validation'
                })
              }
              return
            }
            invoice.requestPreview()
          }}
        >
          {t(invoice.previewPending ? 'pending' : 'preview')}
        </button>
        {invoice.preview && invoice.previewBody && (
          <InvoicePreview preview={invoice.preview} body={invoice.previewBody} documents={documents} />
        )}
        {invoice.uncertain && (
          <p role='status' className='text-sm text-warning-ink'>
            {t('unknownOutcome')}
          </p>
        )}
      </ItFormDialog>
    </div>
  )
}
