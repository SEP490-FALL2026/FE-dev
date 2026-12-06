import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import axios from 'axios'
import { Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { purchaseInvoiceReadingCreate } from '~/shared/api/generated/operations/purchase-invoice-readings/purchase-invoice-reading-create'
import { purchaseInvoiceReadingGet } from '~/shared/api/generated/operations/purchase-invoice-readings/purchase-invoice-reading-get'
import type { InvoiceReadingBodyDto } from '~/shared/api/generated/model/purchase-invoice-readings'
import type { PurchaseInvoiceSubmitBodyDtoLink } from '~/shared/api/generated/model/purchase-invoices'
import { itButtonClass } from '../../shared/components/it-form'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { invoicePrefill, invoiceReadingBody } from '../invoice-prefill'
import { InvoicePrefillReview } from './invoice-prefill-review'

const POLL_INTERVAL_MS = 3000
const POLL_MAX_DURATION_MS = 300000
const SUPPORTED_INVOICE_FILE = /\.(pdf|png|jpe?g)$/i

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
  onApply: (result: ReturnType<typeof invoicePrefill>) => void
}) {
  const { t } = useTranslation('itInvoices')
  const readable = documents.filter((item) => SUPPORTED_INVOICE_FILE.test(item.name))
  const latestId = readable.at(-1)?.id ?? ''
  const [selection, setSelection] = useState<{ id: string; latestId: string }>()
  const selectedId =
    selection?.latestId === latestId && readable.some(({ id }) => id === selection.id) ? selection.id : latestId
  const [attempt, setAttempt] = useState<{ id: string; context: string; serial: number }>()
  const [lastError, setLastError] = useState<{ context: string; key: ReturnType<typeof resolveStartError>['key'] }>()
  const [disabledByPolicy, setDisabledByPolicy] = useState(false)
  const [cooldownUntil, setCooldownUntil] = useState(0)
  const [cooldownSeconds, setCooldownSeconds] = useState(0)
  const [timeoutSerial, setTimeoutSerial] = useState(0)
  const serial = useRef(0)
  const attemptedUploads = useRef(new Set<string>())
  const appliedReadings = useRef(new Set<string>())
  const context = JSON.stringify(invoiceReadingBody(selectedId, link))
  const activeAttempt = attempt?.context === context ? attempt : undefined
  const timedOut = !!activeAttempt && timeoutSerial === activeAttempt.serial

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

  const { isPending: isStarting, mutate: start } = useMutation({
    retry: false,
    mutationFn: ({ body }: { body: InvoiceReadingBodyDto; context: string }) => purchaseInvoiceReadingCreate(body),
    onSuccess: (response, input) => {
      setLastError(undefined)
      if (response.data?.readingId) {
        serial.current += 1
        setAttempt({ id: response.data.readingId, context: input.context, serial: serial.current })
      } else setLastError({ context: input.context, key: 'failed' })
    },
    onError: (error, input) => {
      const resolved = resolveStartError(error)
      if (resolved.key === 'disabled') {
        setDisabledByPolicy(true)
        return
      }
      setLastError({ context: input.context, key: resolved.key })
      if (resolved.retryAfterSeconds > 0) {
        setCooldownUntil(Date.now() + resolved.retryAfterSeconds * 1000)
        setCooldownSeconds(resolved.retryAfterSeconds)
      }
    }
  })

  const readingQuery = useQuery({
    queryKey: ['it-admin', 'invoice-reading', activeAttempt?.id, activeAttempt?.context, activeAttempt?.serial],
    queryFn: ({ signal }) => purchaseInvoiceReadingGet(activeAttempt?.id ?? '', undefined, signal),
    enabled: Boolean(activeAttempt) && !timedOut,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: (query) => {
      const status = query.state.data?.data?.reading.status
      return !status || status === 'PENDING' || status === 'RUNNING' ? POLL_INTERVAL_MS : false
    }
  })
  const reading = activeAttempt ? readingQuery.data?.data?.reading : undefined
  const isPolling =
    !!activeAttempt && !timedOut && (!reading || reading.status === 'PENDING' || reading.status === 'RUNNING')
  const activeSerial = activeAttempt?.serial
  useEffect(() => {
    if (!activeSerial || !isPolling) return
    const timer = window.setTimeout(() => setTimeoutSerial(activeSerial), POLL_MAX_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [activeSerial, isPolling])

  useEffect(() => {
    // Automatic reading is triggered once per new upload. Target changes and failures use the read button.
    if (
      !latestId ||
      latestId !== selectedId ||
      attemptedUploads.current.has(latestId) ||
      disabled ||
      isStarting ||
      isPolling ||
      disabledByPolicy ||
      cooldownUntil
    )
      return
    // StrictMode replays mount effects and temporarily unsubscribes mutation observers.
    // Start after that replay; cleanup must cancel starts from discarded effects.
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      attemptedUploads.current.add(latestId)
      start({ body: JSON.parse(context) as InvoiceReadingBodyDto, context })
    })
    return () => {
      cancelled = true
    }
  }, [context, cooldownUntil, disabled, disabledByPolicy, isPolling, isStarting, latestId, selectedId, start])

  useEffect(() => {
    if (
      disabled ||
      timedOut ||
      !activeAttempt ||
      reading?.status !== 'COMPLETED' ||
      !reading.prefill ||
      reading.documentId !== selectedId
    )
      return
    const applicationKey = JSON.stringify([reading.id, activeAttempt.context])
    if (appliedReadings.current.has(applicationKey)) return
    appliedReadings.current.add(applicationKey)
    onApply(invoicePrefill(reading.prefill))
  }, [activeAttempt, disabled, onApply, reading, selectedId, timedOut])

  if (!selectedId) return null
  const startError = lastError?.context === context ? lastError.key : undefined
  const busy = isStarting || isPolling
  return (
    <section className='space-y-3 rounded-lg border border-border bg-surface-subtle/50 p-3'>
      {readable.length > 1 && (
        <ItChoiceSelect
          label={t('aiReading.selectFile')}
          value={selectedId}
          disabled={disabled || busy}
          onChange={(id) => setSelection({ id, latestId })}
          options={readable.map(({ id, name }) => ({ value: id, label: name }))}
        />
      )}
      <div className='flex flex-wrap items-center gap-2'>
        {!disabledByPolicy && (
          <button
            type='button'
            className={itButtonClass}
            disabled={disabled || busy || cooldownSeconds > 0}
            aria-busy={busy}
            onClick={() => {
              attemptedUploads.current.add(selectedId)
              start({ body: invoiceReadingBody(selectedId, link), context })
            }}
          >
            <Sparkles aria-hidden='true' className='mr-1.5 inline size-4' strokeWidth={1.5} />
            {cooldownSeconds > 0
              ? t('aiReading.rateLimitedCountdown', { seconds: cooldownSeconds })
              : t(
                  busy
                    ? 'aiReading.reading'
                    : reading?.status === 'FAILED'
                      ? 'aiReading.retryAction'
                      : 'aiReading.action'
                )}
          </button>
        )}
        {reading?.simulated && (
          <span className='text-xs font-medium text-warning-ink'>{t('aiReading.simulatedBadge')}</span>
        )}
      </div>
      <p className='text-xs text-muted-foreground'>{t('aiReading.hint')}</p>
      {disabledByPolicy && (
        <p role='status' className='text-xs text-muted-foreground'>
          {t('aiReading.disabled')}
        </p>
      )}
      {startError && cooldownSeconds === 0 && (
        <p role='status' className='text-xs text-danger-ink'>
          {t(`aiReading.${startError}`)}
        </p>
      )}
      {timedOut && (
        <p role='status' className='text-xs text-warning-ink'>
          {t('aiReading.timedOut')}
        </p>
      )}
      {reading?.status === 'NOT_READABLE' && (
        <p role='status' className='text-xs text-warning-ink'>
          {t('aiReading.notReadable')}
        </p>
      )}
      {reading?.status === 'FAILED' && (
        <p role='status' className='text-xs text-danger-ink'>
          {t('aiReading.failed')}
        </p>
      )}
      {reading?.status === 'COMPLETED' && (
        <InvoicePrefillReview
          prefill={reading.prefill}
          isOcr={reading.textSource === 'OCR'}
          truncated={reading.result?.textTruncated}
        />
      )}
    </section>
  )
}
