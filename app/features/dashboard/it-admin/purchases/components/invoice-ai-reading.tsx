import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import axios from 'axios'
import { AlertTriangle, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { purchaseInvoiceReadingCreate } from '~/shared/api/generated/operations/purchase-invoice-readings/purchase-invoice-reading-create'
import { usePurchaseInvoiceReadingGet } from '~/shared/api/generated/operations/purchase-invoice-readings/purchase-invoice-reading-get'
import type { PurchaseInvoiceSubmitBodyDtoLink } from '~/shared/api/generated/model/purchase-invoices'
import type { InvoiceReadingResponseDtoDataReadingResultFields } from '~/shared/api/generated/model/purchase-invoice-readings'
import { itButtonClass, itInputClass } from '../../shared/components/it-form'
import type { InvoiceDraft } from './invoice-fields'

const POLL_INTERVAL_MS = 3_000
const POLL_MAX_DURATION_MS = 5 * 60 * 1_000
const SUPPORTED_INVOICE_FILE = /\.(pdf|png|jpe?g)$/i

const FIELD_TO_DRAFT: readonly [
  keyof InvoiceReadingResponseDtoDataReadingResultFields,
  Exclude<keyof InvoiceDraft, 'paymentSource'>
][] = [
  ['vendorInvoiceNumber', 'number'],
  ['issuedOn', 'issuedOn'],
  ['servicePeriodMonth', 'month'],
  ['quantity', 'quantity'],
  ['unitPriceOriginal', 'unitPrice'],
  ['currency', 'currency'],
  ['netAmount', 'netAmount']
]

type NeedsCheckField = {
  key: Exclude<keyof InvoiceDraft, 'paymentSource'>
  value: string | null
}

function extractDraftPatch(fields: InvoiceReadingResponseDtoDataReadingResultFields, lineCount: number) {
  const patch: Partial<InvoiceDraft> = {}
  const needsCheck: NeedsCheckField[] = []
  const multiLine = lineCount > 1
  for (const [sourceKey, draftKey] of FIELD_TO_DRAFT) {
    if (multiLine && (draftKey === 'quantity' || draftKey === 'unitPrice')) continue
    const entry = fields[sourceKey]
    if (!entry) continue
    const normalizedValue = entry.value != null && entry.value !== '' ? String(entry.value) : null
    if (entry.status === 'NEEDS_CHECK') {
      needsCheck.push({ key: draftKey, value: normalizedValue })
      continue
    }
    if (entry.status !== 'VERIFIED') continue
    if (normalizedValue !== null) {
      patch[draftKey] = normalizedValue
    }
  }
  return { patch, needsCheck }
}

function resolveStartError(error: unknown) {
  const response = axios.isAxiosError<{ error?: { code?: string; details?: { retryAfterSeconds?: unknown } } }>(error)
    ? error.response
    : undefined
  const code = response?.data?.error?.code
  let retryAfterSeconds = 0
  if (code === 'AI.RATE_LIMITED' || response?.status === 429) {
    const fromDetails = Number(response?.data?.error?.details?.retryAfterSeconds)
    const rawHeader = response?.headers?.['retry-after']
    const fromHeader = Number(Array.isArray(rawHeader) ? rawHeader[0] : rawHeader)
    if (Number.isFinite(fromDetails) && fromDetails > 0) retryAfterSeconds = Math.ceil(fromDetails)
    else if (Number.isFinite(fromHeader) && fromHeader > 0) retryAfterSeconds = Math.ceil(fromHeader)
  }
  if (code === 'AI.DISABLED') return { key: 'disabled' as const, retryAfterSeconds: 0 }
  if (code === 'AI.RATE_LIMITED' || response?.status === 429) return { key: 'rateLimited' as const, retryAfterSeconds }
  if (code === 'INVOICE_READING.FILE_TOO_LARGE') return { key: 'fileTooLarge' as const, retryAfterSeconds: 0 }
  if (code === 'AI.PROVIDER_UNAVAILABLE') return { key: 'providerUnavailable' as const, retryAfterSeconds: 0 }
  return { key: 'failed' as const, retryAfterSeconds: 0 }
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
  const readableFiles = documents.filter((item) => SUPPORTED_INVOICE_FILE.test(item.name))
  const latestFileId = readableFiles[readableFiles.length - 1]?.id ?? ''
  const [selection, setSelection] = useState<{ id: string; latestId: string } | null>(null)
  const selectedFile =
    (selection && selection.latestId === latestFileId
      ? readableFiles.find((item) => item.id === selection.id)
      : undefined) ?? readableFiles[readableFiles.length - 1]
  const [readingTarget, setReadingTarget] = useState<{ id: string; documentId: string } | null>(null)
  const [startErrorTarget, setStartErrorTarget] = useState<{
    documentId: string
    key: ReturnType<typeof resolveStartError>['key']
  } | null>(null)
  const [cooldownUntil, setCooldownUntil] = useState(0)
  const [cooldownSeconds, setCooldownSeconds] = useState(0)
  const [disabledByPolicy, setDisabledByPolicy] = useState(false)
  const [timedOutReadingId, setTimedOutReadingId] = useState('')
  const [appliedState, setAppliedState] = useState<{
    readingId: string
    count: number
    needsCheck: NeedsCheckField[]
  } | null>(null)
  const appliedReadingId = useRef('')
  const pollStartedAt = useRef(0)

  const readingId = selectedFile && readingTarget?.documentId === selectedFile.id ? readingTarget.id : ''
  const timedOut = Boolean(readingId && timedOutReadingId === readingId)

  useEffect(() => {
    if (!cooldownUntil) return
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000))
      setCooldownSeconds(remaining)
      if (remaining === 0) setCooldownUntil(0)
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [cooldownUntil])

  const start = useMutation({
    retry: false,
    mutationFn: (documentId: string) => {
      const kind = link.licenseLotId ? 'LICENSE_LOT' : link.subscriptionId ? 'SUBSCRIPTION' : 'REQUEST'
      return purchaseInvoiceReadingCreate({
        documentId,
        kind,
        ...(link.subscriptionId ? { subscriptionId: link.subscriptionId } : {})
      })
    },
    onSuccess: (response, documentId) => {
      setStartErrorTarget(null)
      const id = response.data?.readingId
      if (id) {
        appliedReadingId.current = ''
        pollStartedAt.current = Date.now()
        setTimedOutReadingId('')
        setAppliedState(null)
        setReadingTarget({ id, documentId })
      }
    },
    onError: (error, documentId) => {
      const resolved = resolveStartError(error)
      if (resolved.key === 'disabled') {
        setDisabledByPolicy(true)
        return
      }
      setStartErrorTarget({ documentId, key: resolved.key })
      if (resolved.retryAfterSeconds > 0) {
        setCooldownUntil(Date.now() + resolved.retryAfterSeconds * 1000)
        setCooldownSeconds(resolved.retryAfterSeconds)
      }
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
          setTimedOutReadingId(readingId)
          return false
        }
        return POLL_INTERVAL_MS
      }
    }
  })

  const reading = readingId ? readingQuery.data?.data?.reading : undefined
  const isPolling = Boolean(
    readingId && !timedOut && (!reading || reading.status === 'PENDING' || reading.status === 'RUNNING')
  )

  useEffect(() => {
    if (!reading || !readingId || reading.id !== readingId || reading.status !== 'COMPLETED' || !reading.result) return
    if (appliedReadingId.current === reading.id) return
    appliedReadingId.current = reading.id
    const { patch, needsCheck: flagged } = extractDraftPatch(reading.result.fields, reading.result.lines?.length ?? 0)
    const keys = Object.keys(patch)
    setAppliedState({ readingId: reading.id, count: keys.length, needsCheck: flagged })
    if (keys.length > 0) onApply(patch)
  }, [reading, readingId, onApply])

  if (!selectedFile) return null
  const startErrorKey = startErrorTarget?.documentId === selectedFile.id ? startErrorTarget.key : null
  const appliedCount = reading && appliedState?.readingId === reading.id ? appliedState.count : null
  const needsCheck = reading && appliedState?.readingId === reading.id ? appliedState.needsCheck : []
  const suggestedCheckFields = needsCheck.filter(
    (item): item is { key: Exclude<keyof InvoiceDraft, 'paymentSource'>; value: string } => item.value !== null
  )
  const extractedLines = reading?.status === 'COMPLETED' ? (reading.result?.lines ?? []) : []
  const isOcr = reading?.textSource === 'OCR'
  const isRetry = reading?.status === 'FAILED'

  return (
    <section className='space-y-2 rounded-lg border border-border/70 bg-surface-subtle/50 p-3'>
      {readableFiles.length > 1 && (
        <label className='grid gap-1 text-xs font-medium text-foreground'>
          <span>{translate('aiReading.selectFile')}</span>
          <select
            className={itInputClass}
            disabled={disabled || start.isPending || isPolling}
            value={selectedFile.id}
            onChange={(event) => {
              setSelection({ id: event.target.value, latestId: latestFileId })
              setStartErrorTarget(null)
            }}
          >
            {readableFiles.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className='flex flex-wrap items-center justify-between gap-2'>
        {!disabledByPolicy && (
          <button
            type='button'
            className={itButtonClass}
            disabled={disabled || start.isPending || isPolling || cooldownSeconds > 0}
            aria-busy={start.isPending || isPolling}
            onClick={() => start.mutate(selectedFile.id)}
          >
            <Sparkles aria-hidden='true' className='mr-1.5 inline size-4' strokeWidth={1.5} />
            {translate(
              start.isPending || isPolling
                ? 'aiReading.reading'
                : isRetry
                  ? 'aiReading.retryAction'
                  : 'aiReading.action'
            )}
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
          {startErrorKey === 'rateLimited' && cooldownSeconds > 0
            ? translate('aiReading.rateLimitedCountdown', { seconds: cooldownSeconds })
            : translate(`aiReading.${startErrorKey}`)}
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
          {isOcr && (
            <div className='flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-2.5 py-2 text-warning-ink'>
              <AlertTriangle aria-hidden='true' className='mt-0.5 size-4 shrink-0' strokeWidth={1.5} />
              <p className='font-medium'>{translate('aiReading.ocrBanner')}</p>
            </div>
          )}
          <p className='font-medium text-foreground'>
            {appliedCount > 0
              ? translate('aiReading.applied', { count: appliedCount })
              : translate('aiReading.noFields')}
          </p>
          {needsCheck.length > 0 && (
            <div className='space-y-1.5 rounded-md border border-warning/30 bg-surface p-2.5'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <p className='text-warning-ink'>
                  {translate('aiReading.needsCheck', {
                    fields: needsCheck.map((item) => translate(item.key)).join(', ')
                  })}
                </p>
                {suggestedCheckFields.length > 1 && (
                  <button
                    type='button'
                    className={itButtonClass}
                    disabled={disabled}
                    onClick={() => {
                      const patch: Partial<InvoiceDraft> = {}
                      for (const item of suggestedCheckFields) patch[item.key] = item.value
                      onApply(patch)
                    }}
                  >
                    {translate('aiReading.applyAllSuggested')}
                  </button>
                )}
              </div>
              {suggestedCheckFields.length > 0 && (
                <ul className='divide-y divide-border/50'>
                  {suggestedCheckFields.map((item) => (
                    <li key={item.key} className='flex flex-wrap items-center justify-between gap-2 py-1.5'>
                      <span className='min-w-0 flex-1 text-foreground'>
                        <span className='text-muted-foreground'>{translate(item.key)}:</span>{' '}
                        <span className='font-mono font-medium'>{item.value}</span>
                      </span>
                      <button
                        type='button'
                        className={itButtonClass}
                        disabled={disabled}
                        onClick={() => onApply({ [item.key]: item.value })}
                      >
                        {translate('aiReading.applySuggested')}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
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
                    {extractedLines.map((line, index) => (
                      <tr key={index}>
                        <td className='px-2 py-1'>{line.description.value ?? '—'}</td>
                        <td className='px-2 py-1 text-right font-mono tabular-nums'>{line.quantity.value ?? '—'}</td>
                        <td className='px-2 py-1 text-right font-mono tabular-nums'>{line.unitPrice.value ?? '—'}</td>
                        <td className='px-2 py-1 text-right font-mono tabular-nums'>{line.amount.value ?? '—'}</td>
                        <td className='px-2 py-1 font-mono tabular-nums'>{line.period.value ?? '—'}</td>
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
