import { InvoiceSubscriptionLink } from './invoice-subscription-link'
import { useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import axios from 'axios'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { purchaseInvoicePreview } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-preview'
import { purchaseInvoiceSubmit } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-submit'
import { purchaseInvoiceResubmit } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-resubmit'
import { purchaseInvoiceList } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-list'
import { getPurchaseInvoiceListQueryKey } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-list'
import { getPurchaseInvoiceMissingPeriodListQueryKey } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-missing-period-list'
import type {
  PurchaseInvoiceSubmitBodyDtoLink,
  PurchaseInvoicePreviewResponseDtoData
} from '~/shared/api/generated/model/purchase-invoices'
import { ItFormDialog, itButtonClass } from '../../shared/components/it-form'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { getItError } from '../../shared/hooks/it-errors'
import { formatMoney, isOptionalMoneyAmount, isValidMoneyAmount } from '~/shared/lib/money'
import { InvoiceFields, type InvoiceDraft } from './invoice-fields'
import { InvoiceDocumentUpload } from './invoice-document-upload'
import { InvoiceAiReading } from './invoice-ai-reading'
import { useInvoiceResponsibility } from '../hooks/use-invoice-responsibility'
import { ItQueryState } from '../../shared/components/it-query-state'

export function InvoiceEntry({
  link,
  month = '',
  resubmissionId,
  onBack,
  onSubmitted
}: {
  link: PurchaseInvoiceSubmitBodyDtoLink
  month?: string
  resubmissionId?: string
  onBack: () => void
  onSubmitted: (id: string) => void
}) {
  const { t: translate, i18n } = useTranslation('itInvoices')
  const [invoiceLink, setInvoiceLink] = useState(link)
  const access = useInvoiceResponsibility(invoiceLink)
  const [denied, setDenied] = useState(false)
  const lock = useRef(false)
  const needsSubscriptionLink = Boolean(
    link.subscriptionId && (!resubmissionId || (!link.seatPurchaseId && !link.subscriptionLineIds?.length))
  )
  const [linkReady, setLinkReady] = useState(!needsSubscriptionLink)
  const [draft, setDraft] = useState<InvoiceDraft>({
    number: '',
    issuedOn: '',
    month,
    quantity: '1',
    unitPrice: '',
    currency: 'VND',
    netAmount: '',
    deductibleTax: '',
    nonDeductibleTax: '',
    paymentSource: 'COMPANY_CARD'
  })
  const [documents, setDocuments] = useState<{ id: string; name: string }[]>([])
  const [preview, setPreview] = useState<PurchaseInvoicePreviewResponseDtoData>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof InvoiceDraft, string>>>({})
  const [uncertain, setUncertain] = useState(false)
  const [uploading, setUploading] = useState(true)
  const [uploadPending, setUploadPending] = useState(false)
  const formContainer = useRef<HTMLDivElement>(null)
  const feedback = useItMutationFeedback([
    getPurchaseInvoiceListQueryKey(),
    getPurchaseInvoiceMissingPeriodListQueryKey()
  ])
  function resolveFieldErrors(error: unknown): Partial<Record<keyof InvoiceDraft, string>> {
    if (
      !axios.isAxiosError<{ error?: { code?: string; message?: string; details?: Record<string, unknown> } }>(error)
    ) {
      return {}
    }
    const payload = error.response?.data?.error
    const code = payload?.code
    const details = payload?.details
    if (code === 'PURCHASE_INVOICE.ISSUED_IN_FUTURE') {
      return {
        issuedOn: payload?.message || translate('dateErrors.issuedInFuture', { today: String(details?.today ?? '') })
      }
    }
    if (code === 'PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE') {
      return {
        month:
          payload?.message ||
          translate('dateErrors.serviceMonthOutOfRange', {
            earliest: String(details?.earliest ?? ''),
            latest: String(details?.latest ?? '')
          })
      }
    }
    if (code === 'VALIDATION_ERROR' && Array.isArray(details?.issues)) {
      const hasIssuedOn = (details.issues as { path?: unknown }[]).some((issue) =>
        Array.isArray(issue?.path) ? issue.path.includes('issuedOn') : issue?.path === 'issuedOn'
      )
      if (hasIssuedOn) return { issuedOn: translate('dateErrors.issuedTooOld') }
    }
    return {}
  }
  function body() {
    return {
      link: invoiceLink,
      vendorInvoiceNumber: draft.number.trim(),
      issuedOn: draft.issuedOn,
      servicePeriodMonth: draft.month,
      quantity: Number(draft.quantity),
      unitPriceOriginal: { amount: draft.unitPrice, currency: draft.currency },
      netAmount: { amount: draft.netAmount },
      paymentSource: draft.paymentSource,
      ...(draft.deductibleTax ? { deductibleTax: { amount: draft.deductibleTax } } : {}),
      ...(draft.nonDeductibleTax ? { nonDeductibleTax: { amount: draft.nonDeductibleTax } } : {})
    }
  }
  const previewMutation = useMutation({
    retry: false,
    mutationFn: () => purchaseInvoicePreview(body()),
    onSuccess: (result) => {
      setFieldErrors({})
      setPreview(result.data)
    },
    onError: async (error) => {
      setPreview(null)
      setFieldErrors(resolveFieldErrors(error))
      if (getItError(error).key === 'notResponsible') setDenied(true)
      await feedback.onError(error)
    }
  })
  const submit = useMutation({
    retry: false,
    mutationFn: () => {
      const { link: invoiceLink, ...details } = body()
      const data = { ...details, documentIds: documents.map((item) => item.id) }
      return resubmissionId
        ? purchaseInvoiceResubmit(resubmissionId, data)
        : purchaseInvoiceSubmit({ ...data, link: invoiceLink })
    },
    onSuccess: async (result) => {
      setFieldErrors({})
      if (!result.data?.id) {
        setUncertain(true)
        await purchaseInvoiceList({
          ...(invoiceLink.requestId ? { requestId: invoiceLink.requestId } : {}),
          ...(invoiceLink.subscriptionId ? { subscriptionId: invoiceLink.subscriptionId } : {}),
          servicePeriodMonth: draft.month,
          page: 1,
          pageSize: 100
        }).catch(() => undefined)
        toast.error(translate('unknownOutcome'), { id: 'it-admin-write' })
        return
      }
      await feedback.onSuccess()
      onSubmitted(result.data.id)
    },
    onError: async (error) => {
      setFieldErrors(resolveFieldErrors(error))
      if (getItError(error).key === 'notResponsible') setDenied(true)
      if (getItError(error).key === 'unknownOutcome') {
        setUncertain(true)
        await purchaseInvoiceList({
          ...(invoiceLink.requestId ? { requestId: invoiceLink.requestId } : {}),
          ...(invoiceLink.subscriptionId ? { subscriptionId: invoiceLink.subscriptionId } : {}),
          servicePeriodMonth: draft.month,
          page: 1,
          pageSize: 100
        }).catch(() => undefined)
      }
      setPreview(null)
      await feedback.onError(error)
    },
    onSettled: () => {
      lock.current = false
    }
  })
  const pending = previewMutation.isPending || submit.isPending
  const validAmounts =
    isValidMoneyAmount(draft.unitPrice) &&
    isValidMoneyAmount(draft.netAmount) &&
    /^\d+$/.test(draft.netAmount) &&
    isOptionalMoneyAmount(draft.deductibleTax) &&
    (draft.deductibleTax === '' || /^\d+$/.test(draft.deductibleTax)) &&
    isOptionalMoneyAmount(draft.nonDeductibleTax) &&
    (draft.nonDeductibleTax === '' || /^\d+$/.test(draft.nonDeductibleTax))
  return (
    <div ref={formContainer}>
      <ItFormDialog
        page
        title={translate(resubmissionId ? 'resubmit' : 'submit')}
        onClose={onBack}
        pending={pending || uploadPending}
        submitLabel={translate('confirm')}
        submitDisabled={
          !access.canSubmit ||
          denied ||
          !linkReady ||
          !preview ||
          !documents.length ||
          uncertain ||
          uploading ||
          !validAmounts
        }
        onSubmit={(event) => {
          event.preventDefault()
          if (
            access.canSubmit &&
            !denied &&
            linkReady &&
            preview &&
            documents.length &&
            !pending &&
            !uploading &&
            !uncertain &&
            validAmounts &&
            !lock.current
          ) {
            lock.current = true
            submit.mutate()
          }
        }}
      >
        <p className='text-sm text-muted-foreground'>{translate('sourceHint')}</p>
        <ItQueryState query={access.me}>{null}</ItQueryState>
        {(link.requestId || access.lot.data?.data?.purpose === 'REQUEST') && (
          <ItQueryState query={access.request}>{null}</ItQueryState>
        )}
        {(link.subscriptionId || link.licenseLotId) && (
          <ItQueryState query={link.subscriptionId ? access.subscription : access.lot}>{null}</ItQueryState>
        )}
        {((access.ready && !access.canSubmit) || denied) && (
          <p role='status' className='break-words text-sm text-muted-foreground'>
            {translate('responsibleHint', { id: access.responsibleId ?? translate('unavailable') })}
          </p>
        )}
        {needsSubscriptionLink && (
          <InvoiceSubscriptionLink
            link={invoiceLink}
            onReady={setLinkReady}
            disabled={pending || uncertain}
            onChange={(next) => {
              setInvoiceLink(next)
              setPreview(null)
            }}
          />
        )}
        <InvoiceFields
          draft={draft}
          disabled={pending || uncertain}
          fieldErrors={fieldErrors}
          onChange={(key, value) => {
            setDraft((previous) => ({ ...previous, [key]: value }))
            setFieldErrors((previous) => {
              if (!previous[key]) return previous
              const next = { ...previous }
              delete next[key]
              return next
            })
            setPreview(null)
          }}
        />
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
          <button type='button' className={itButtonClass} disabled={uploadPending} onClick={() => setUploading(false)}>
            {translate('stopAdding')}
          </button>
        )}
        {documents.length > 0 && (
          <section className='space-y-2'>
            <h2 className='font-medium'>{translate('uploaded')}</h2>
            {documents.map((document) => (
              <div key={document.id} className='flex flex-wrap items-center justify-between gap-2 text-sm'>
                <p className='min-w-0 flex-1 break-words'>{document.name}</p>
                <button
                  type='button'
                  className={itButtonClass}
                  disabled={pending || uploadPending || uncertain}
                  onClick={() => {
                    setDocuments((previous) => {
                      const next = previous.filter((item) => item.id !== document.id)
                      if (next.length === 0) setUploading(true)
                      return next
                    })
                    setPreview(null)
                  }}
                >
                  {translate('remove', { name: document.name })}
                </button>
              </div>
            ))}
            {documents.length < 20 && !uploading && (
              <button type='button' className={itButtonClass} onClick={() => setUploading(true)}>
                {translate('upload')}
              </button>
            )}
            <InvoiceAiReading
              documents={documents}
              link={invoiceLink}
              disabled={pending || uploadPending || uncertain}
              onApply={(patch) => {
                setDraft((previous) => ({ ...previous, ...patch }))
                setFieldErrors((previous) => {
                  const next = { ...previous }
                  for (const key of Object.keys(patch) as (keyof InvoiceDraft)[]) delete next[key]
                  return next
                })
                setPreview(null)
              }}
            />
          </section>
        )}
        <button
          type='button'
          className={itButtonClass}
          disabled={!access.canSubmit || denied || !linkReady || pending || !documents.length || uncertain || uploading}
          aria-busy={previewMutation.isPending}
          onClick={() => {
            if (validAmounts && formContainer.current?.querySelector('form')?.reportValidity()) previewMutation.mutate()
          }}
        >
          {translate(previewMutation.isPending ? 'pending' : 'preview')}
        </button>
        {preview && (
          <section className='space-y-2 rounded-lg border border-border p-4'>
            <h2 className='font-semibold'>{translate('previewTitle')}</h2>
            <p className='text-sm text-muted-foreground'>{translate('previewHint')}</p>
            <p>
              {translate(`labels.${preview.label}`, { defaultValue: translate('unavailable') })} ·{' '}
              {preview.servicePeriodMonth}
            </p>
            {preview.periodIndex != null && (
              <p className='text-sm'>
                {translate('periodPosition', {
                  index: preview.periodIndex,
                  total: preview.periodCount ?? translate('ongoing')
                })}
              </p>
            )}
            <dl className='grid gap-3 text-sm sm:grid-cols-2'>
              <div>
                <dt className='text-muted-foreground'>{translate('chargedCostCenter')}</dt>
                <dd>{translate(preview.chargedCostCenter ? 'allocated' : 'unallocated')}</dd>
              </div>
              <div>
                <dt className='text-muted-foreground'>{translate('commitmentRemaining')}</dt>
                <dd className='font-mono tabular-nums'>
                  {preview.commitment
                    ? formatMoney(preview.commitment.remaining, i18n.language)
                    : translate('unavailable')}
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
        )}
        {uncertain && (
          <p role='status' className='text-sm text-warning-ink'>
            {translate('unknownOutcome')}
          </p>
        )}
      </ItFormDialog>
    </div>
  )
}
