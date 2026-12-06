import { useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { purchaseInvoicePreview } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-preview'
import { purchaseInvoiceSubmit } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-submit'
import { purchaseInvoiceResubmit } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-resubmit'
import { getPurchaseInvoiceGetQueryKey } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-get'
import {
  getPurchaseInvoiceListQueryKey,
  purchaseInvoiceList
} from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-list'
import { getPurchaseInvoiceMissingPeriodListQueryKey } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-missing-period-list'
import type {
  PurchaseInvoicePreviewBodyDto,
  PurchaseInvoicePreviewResponseDtoData,
  PurchaseInvoiceResponseDtoData,
  PurchaseInvoiceSubmitBodyDtoLink
} from '~/shared/api/generated/model/purchase-invoices'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { getItError } from '../../shared/hooks/it-errors'
import {
  buildInvoiceBody,
  buildInvoiceSubmission,
  initialInvoiceDraft,
  invoiceExchangeErrors,
  invoicePreviewKey,
  invoiceAmountErrors,
  type InvoiceDraft,
  type InvoiceFieldErrors
} from '../invoice-draft'
import { mergeInvoicePrefill, type invoicePrefill } from '../invoice-prefill'
import { convertInvoiceNetAmount } from '../invoice-exchange'
import { resolveInvoiceFieldErrors } from '../invoice-field-errors'

export function useInvoiceEntry({
  link,
  month,
  previousInvoice,
  resubmissionId,
  documentIds,
  onSubmitted
}: {
  link: PurchaseInvoiceSubmitBodyDtoLink
  month: string
  previousInvoice?: PurchaseInvoiceResponseDtoData
  resubmissionId?: string
  documentIds: string[]
  onSubmitted: (id: string) => void
}) {
  const { t } = useTranslation('itInvoices')
  const [invoiceLink, setInvoiceLink] = useState(link)
  const [draft, setDraft] = useState(() => initialInvoiceDraft(month, previousInvoice))
  const [denied, setDenied] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<InvoiceFieldErrors>({})
  const [touchedFields, setTouchedFields] = useState<ReadonlySet<keyof InvoiceDraft>>(() => new Set())
  const [previewState, setPreview] = useState<{
    key: string
    data: PurchaseInvoicePreviewResponseDtoData
    body: PurchaseInvoicePreviewBodyDto
  }>()
  const edited = useRef(new Set<keyof InvoiceDraft>(month ? ['month'] : []))
  const editedLink = useRef(Boolean(link.seatPurchaseId || link.subscriptionLineIds?.length || resubmissionId))
  const submitLock = useRef(false)
  const body = buildInvoiceBody(draft, invoiceLink)
  const payloadKey = invoicePreviewKey(body, documentIds)
  const preview = previewState?.key === payloadKey ? previewState.data : null
  if (previewState && previewState.key !== payloadKey) setPreview(undefined)

  const feedback = useItMutationFeedback([
    getPurchaseInvoiceListQueryKey(),
    getPurchaseInvoiceMissingPeriodListQueryKey(),
    ...(resubmissionId ? [getPurchaseInvoiceGetQueryKey(resubmissionId)] : [])
  ])

  async function readAfterUnknownOutcome(body: PurchaseInvoicePreviewBodyDto) {
    setUncertain(true)
    await purchaseInvoiceList({
      requestId: body.link.requestId,
      subscriptionId: body.link.subscriptionId,
      servicePeriodMonth: body.servicePeriodMonth,
      page: 1,
      pageSize: 100
    }).catch(() => undefined)
  }

  const previewMutation = useMutation({
    retry: false,
    mutationFn: (input: { body: PurchaseInvoicePreviewBodyDto; key: string }) => purchaseInvoicePreview(input.body),
    onSuccess: (result, input) => {
      setFieldErrors({})
      setPreview({ key: input.key, data: result.data, body: input.body })
    },
    onError: async (error) => {
      setPreview(undefined)
      setFieldErrors(resolveInvoiceFieldErrors(error, t))
      if (getItError(error).key === 'notResponsible') setDenied(true)
      await feedback.onError(error)
    }
  })
  const submit = useMutation({
    retry: false,
    mutationFn: (input: { body: PurchaseInvoicePreviewBodyDto; documentIds: string[] }) =>
      resubmissionId
        ? purchaseInvoiceResubmit(resubmissionId, buildInvoiceSubmission(input.body, input.documentIds, true))
        : purchaseInvoiceSubmit(buildInvoiceSubmission(input.body, input.documentIds, false)),
    onSuccess: async (result, input) => {
      setFieldErrors({})
      if (!result.data?.id) {
        await readAfterUnknownOutcome(input.body)
        await feedback.refresh()
        toast.error(t('unknownOutcome'), { id: 'it-admin-write' })
        return
      }
      await feedback.onSuccess(result)
      onSubmitted(result.data.id)
    },
    onError: async (error, input) => {
      setPreview(undefined)
      setFieldErrors(resolveInvoiceFieldErrors(error, t))
      if (getItError(error).key === 'notResponsible') setDenied(true)
      if (getItError(error).key === 'unknownOutcome') await readAfterUnknownOutcome(input.body)
      await feedback.onError(error)
    },
    onSettled: () => {
      submitLock.current = false
    }
  })

  function edit(fields: Partial<InvoiceDraft>, calculate = false) {
    const keys = Object.keys(fields) as (keyof InvoiceDraft)[]
    for (const key of keys) edited.current.add(key)
    setTouchedFields((previous) => new Set([...previous, ...keys]))
    const preserveNet = edited.current.has('netAmount') || Boolean(previousInvoice?.netAmount.amount)
    setDraft((current) => {
      const currencyChange = fields.currency !== undefined && fields.currency !== current.currency
      const next = {
        ...current,
        ...(currencyChange ? { rate: '', rateDate: '', netOriginal: '', source: 'RATE_TABLE' as const } : {}),
        ...fields
      }
      if (calculate && !preserveNet) {
        next.netAmount = convertInvoiceNetAmount(next.netOriginal, next.rate, next.cardFeeBp) ?? next.netAmount
      }
      return next
    })
    setFieldErrors((previous) => {
      const next = { ...previous }
      const changed = new Set(keys)
      if (fields.currency !== undefined && fields.currency !== draft.currency)
        for (const field of ['rate', 'rateDate', 'netOriginal'] as const) changed.add(field)
      if (calculate && !preserveNet) changed.add('netAmount')
      for (const field of changed) delete next[field]
      return next
    })
  }

  function applyPrefill(prefill: ReturnType<typeof invoicePrefill>) {
    const edits = new Set(edited.current)
    setDraft((current) => mergeInvoicePrefill(current, prefill.patch, edits))
    if (
      !editedLink.current &&
      invoiceLink.subscriptionId &&
      invoiceLink.subscriptionId === prefill.subscriptionId &&
      !invoiceLink.seatPurchaseId &&
      prefill.subscriptionLineIds.length
    ) {
      setInvoiceLink({ ...invoiceLink, subscriptionLineIds: prefill.subscriptionLineIds })
    }
    setFieldErrors({})
  }

  const exchangeErrors = invoiceExchangeErrors(draft, body)
  const validationErrors = { ...invoiceAmountErrors(draft), ...exchangeErrors }
  const valid = Object.keys(validationErrors).length === 0

  function validate() {
    const errors = Object.fromEntries(Object.entries(validationErrors).map(([field, key]) => [field, t(key)]))
    setFieldErrors(errors)
    if (!valid) toast.error(t('validation.checkFields'), { id: 'it-invoice-validation' })
    return errors
  }
  return {
    draft,
    invoiceLink,
    edit,
    applyPrefill,
    changeLink: (next: PurchaseInvoiceSubmitBodyDtoLink) => {
      editedLink.current = true
      setInvoiceLink(next)
    },
    fieldErrors: {
      ...Object.fromEntries(
        Object.entries(invoiceAmountErrors(draft))
          .filter(
            ([field]) => draft[field as keyof InvoiceDraft] !== '' || touchedFields.has(field as keyof InvoiceDraft)
          )
          .map(([field, key]) => [field, t(key)])
      ),
      ...Object.fromEntries(Object.entries(exchangeErrors).map(([field, key]) => [field, t(key)])),
      ...fieldErrors
    },
    markNativeError: (field: string, label: string) => {
      const validationKey = validationErrors[field as keyof InvoiceDraft]
      if (Object.hasOwn(draft, field))
        setFieldErrors((previous) => ({
          ...previous,
          [field]: validationKey ? t(validationKey) : t('validation.nativeField', { field: label })
        }))
    },
    preview,
    previewBody: preview ? previewState?.body : undefined,
    exchange: body.exchange,
    denied,
    uncertain,
    valid,
    pending: previewMutation.isPending || submit.isPending,
    previewPending: previewMutation.isPending,
    validate,
    requestPreview: () => {
      if (!valid) {
        validate()
        return
      }
      previewMutation.mutate({ body, key: payloadKey })
    },
    submit: () => {
      if (!valid || !preview || submitLock.current) return
      submitLock.current = true
      submit.mutate({ body, documentIds })
    }
  }
}
