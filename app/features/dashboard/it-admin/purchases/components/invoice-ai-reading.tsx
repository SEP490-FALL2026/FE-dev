import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import axios from 'axios'
import { Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { purchaseInvoiceReadingCreate } from '~/shared/api/generated/operations/purchase-invoice-readings/purchase-invoice-reading-create'
import { usePurchaseInvoiceReadingGet } from '~/shared/api/generated/operations/purchase-invoice-readings/purchase-invoice-reading-get'
import type { PurchaseInvoiceSubmitBodyDtoLink } from '~/shared/api/generated/model/purchase-invoices'
import type { InvoiceReadingResponseDtoDataReadingResultFields } from '~/shared/api/generated/model/purchase-invoice-readings'
import { itButtonClass } from '../../shared/components/it-form'
import type { InvoiceDraft } from './invoice-fields'

const POLL_INTERVAL_MS = 3_000
const POLL_MAX_DURATION_MS = 5 * 60 * 1_000

const FIELD_TO_DRAFT: readonly [keyof InvoiceReadingResponseDtoDataReadingResultFields, keyof InvoiceDraft][] = [
  ['vendorInvoiceNumber', 'number'],
  ['issuedOn', 'issuedOn'],
  ['servicePeriodMonth', 'month'],
  ['quantity', 'quantity'],
  ['unitPriceOriginal', 'unitPrice'],
  ['currency', 'currency'],
  ['netAmount', 'netAmount'],
  ['deductibleTax', 'deductibleTax'],
  ['nonDeductibleTax', 'nonDeductibleTax'],
  ['paymentSource', 'paymentSource']
]

function extractDraftPatch(fields: InvoiceReadingResponseDtoDataReadingResultFields) {
  const patch: Partial<InvoiceDraft> = {}
  const needsCheck: (keyof InvoiceDraft)[] = []
  for (const [sourceKey, draftKey] of FIELD_TO_DRAFT) {
    const entry = fields[sourceKey]
    if (!entry) continue
    if (entry.status === 'NEEDS_CHECK') {
      needsCheck.push(draftKey)
      continue
    }
    if (entry.status !== 'VERIFIED') continue
    if (entry.value != null && entry.value !== '') {
      if (draftKey === 'paymentSource') {
        if (entry.value === 'COMPANY_CARD' || entry.value === 'IT_ADVANCE') patch.paymentSource = entry.value
      } else {
        patch[draftKey] = String(entry.value)
      }
    }
  }
  return { patch, needsCheck }
}

function resolveStartErrorKey(error: unknown) {
  const code = axios.isAxiosError<{ error?: { code?: string } }>(error) ? error.response?.data?.error?.code : undefined
  if (code === 'AI.DISABLED') return 'disabled' as const
  if (code === 'AI.RATE_LIMITED') return 'rateLimited' as const
  if (code === 'INVOICE_READING.FILE_TOO_LARGE') return 'fileTooLarge' as const
  if (code === 'AI.PROVIDER_UNAVAILABLE') return 'providerUnavailable' as const
  return 'failed' as const
}

export function InvoiceAiReading({
  documents,
  link,
  disabled,
  onApply
}: {
  documents: { id: string; name: string }[]
  link: PurchaseInvoiceSubmitBodyDtoLink
  disabled: boolean
  onApply: (patch: Partial<InvoiceDraft>) => void
}) {
  const { t: translate } = useTranslation('itInvoices')
  const pdf = documents.find((item) => item.name.toLowerCase().endsWith('.pdf'))
  const [readingId, setReadingId] = useState('')
  const [disabledByPolicy, setDisabledByPolicy] = useState(false)
  const [timedOut, setTimedOut] = useState(false)
  const [appliedCount, setAppliedCount] = useState<number | null>(null)
  const [needsCheck, setNeedsCheck] = useState<(keyof InvoiceDraft)[]>([])
  const appliedReadingId = useRef('')
  const pollStartedAt = useRef(0)

  const start = useMutation({
    retry: false,
    mutationFn: () => {
      if (!pdf) throw new Error('No PDF')
      const kind = link.licenseLotId ? 'LICENSE_LOT' : link.subscriptionId ? 'SUBSCRIPTION' : 'REQUEST'
      return purchaseInvoiceReadingCreate({
        documentId: pdf.id,
        kind,
        ...(link.subscriptionId ? { subscriptionId: link.subscriptionId } : {})
      })
    },
    onSuccess: (response) => {
      const id = response.data?.readingId
      if (id) {
        appliedReadingId.current = ''
        pollStartedAt.current = Date.now()
        setTimedOut(false)
        setAppliedCount(null)
        setNeedsCheck([])
        setReadingId(id)
      }
    },
    onError: (error) => {
      if (resolveStartErrorKey(error) === 'disabled') setDisabledByPolicy(true)
    }
  })

  const readingQuery = usePurchaseInvoiceReadingGet(readingId, {
    query: {
      enabled: Boolean(readingId) && !timedOut,
      retry: false,
      refetchInterval: (query) => {
        const status = query.state.data?.data?.reading.status
        if (status && status !== 'PENDING' && status !== 'RUNNING') return false
        if (pollStartedAt.current && Date.now() - pollStartedAt.current >= POLL_MAX_DURATION_MS) {
          setTimedOut(true)
          return false
        }
        return POLL_INTERVAL_MS
      }
    }
  })

  const reading = readingQuery.data?.data?.reading
  const isPolling = Boolean(
    readingId && !timedOut && (!reading || reading.status === 'PENDING' || reading.status === 'RUNNING')
  )

  useEffect(() => {
    if (!reading || reading.status !== 'COMPLETED' || !reading.result) return
    if (appliedReadingId.current === reading.id) return
    appliedReadingId.current = reading.id
    const { patch, needsCheck: flagged } = extractDraftPatch(reading.result.fields)
    const keys = Object.keys(patch)
    setAppliedCount(keys.length)
    setNeedsCheck(flagged)
    if (keys.length > 0) onApply(patch)
  }, [reading, onApply])

  if (!pdf) return null
  const startErrorKey = start.isError ? resolveStartErrorKey(start.error) : null
  const extractedLines = reading?.status === 'COMPLETED' ? (reading.result?.lines ?? []) : []

  return (
    <section className='space-y-2 rounded-lg border border-border/70 bg-surface-subtle/50 p-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        {!disabledByPolicy && (
          <button
            type='button'
            className={itButtonClass}
            disabled={disabled || start.isPending || isPolling}
            aria-busy={start.isPending || isPolling}
            onClick={() => start.mutate()}
          >
            <Sparkles aria-hidden='true' className='mr-1.5 inline size-4' strokeWidth={1.5} />
            {translate(start.isPending || isPolling ? 'aiReading.reading' : 'aiReading.action')}
          </button>
        )}
        {reading?.simulated && (
          <span className='rounded-md border border-warning/40 bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning-ink'>
            {translate('aiReading.simulatedBadge')}
          </span>
        )}
      </div>
      <p className='text-xs text-muted-foreground'>{translate('aiReading.hint')}</p>
      {disabledByPolicy && (
        <p role='status' className='text-xs text-muted-foreground'>
          {translate('aiReading.disabled')}
        </p>
      )}
      {startErrorKey && startErrorKey !== 'disabled' && (
        <p role='status' className='text-xs text-danger-ink'>
          {translate(`aiReading.${startErrorKey}`)}
        </p>
      )}
      {timedOut && (
        <p role='status' className='text-xs text-warning-ink'>
          {translate('aiReading.timedOut')}
        </p>
      )}
      {reading?.status === 'NOT_READABLE' && (
        <p role='status' className='text-xs text-warning-ink'>
          {translate('aiReading.notReadable')}
        </p>
      )}
      {reading?.status === 'FAILED' && (
        <p role='status' className='text-xs text-danger-ink'>
          {translate('aiReading.failed')}
        </p>
      )}
      {reading?.status === 'COMPLETED' && appliedCount !== null && (
        <div role='status' className='space-y-2 text-xs'>
          <p className='font-medium text-foreground'>
            {appliedCount > 0
              ? translate('aiReading.applied', { count: appliedCount })
              : translate('aiReading.noFields')}
          </p>
          {needsCheck.length > 0 && (
            <p className='text-warning-ink'>
              {translate('aiReading.needsCheck', {
                fields: needsCheck.map((key) => translate(key)).join(', ')
              })}
            </p>
          )}
          {reading.result?.textTruncated && <p className='text-warning-ink'>{translate('aiReading.truncated')}</p>}
          {reading.result?.checks.map((check) => (
            <p key={check} className='text-warning-ink'>
              {translate(`aiReading.checks.${check}`)}
            </p>
          ))}
          {extractedLines.length > 0 && (
            <div className='space-y-1 pt-1'>
              <p className='font-medium text-foreground'>{translate('aiReading.linesTitle')}</p>
              <div className='overflow-x-auto rounded border border-border/70'>
                <table className='w-full text-left text-xs'>
                  <thead className='bg-surface-subtle text-muted-foreground'>
                    <tr>
                      <th className='px-2 py-1'>{translate('aiReading.lineDescription')}</th>
                      <th className='px-2 py-1 text-right'>{translate('aiReading.lineQuantity')}</th>
                      <th className='px-2 py-1 text-right'>{translate('aiReading.lineUnitPrice')}</th>
                      <th className='px-2 py-1 text-right'>{translate('aiReading.lineAmount')}</th>
                      <th className='px-2 py-1'>{translate('aiReading.linePeriod')}</th>
                    </tr>
                  </thead>
                  <tbody className='divide-y divide-border/60'>
                    {extractedLines.map((item, index) => (
                      <tr key={`${item.subscriptionLineId ?? 'line'}-${index}`}>
                        <td className='px-2 py-1'>{item.description.value ?? translate('unavailable')}</td>
                        <td className='px-2 py-1 text-right font-mono tabular-nums'>
                          {item.quantity.value ?? translate('unavailable')}
                        </td>
                        <td className='px-2 py-1 text-right font-mono tabular-nums'>
                          {item.unitPrice.value ?? translate('unavailable')}
                        </td>
                        <td className='px-2 py-1 text-right font-mono tabular-nums'>
                          {item.amount.value ?? translate('unavailable')}
                        </td>
                        <td className='px-2 py-1 font-mono'>{item.period.value ?? translate('unavailable')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
