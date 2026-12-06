import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { adminButtonClass } from '~/shared/ui/form-dialog'
import type { ReviewSigningChallengeResponseDtoData } from '~/shared/api/generated/model/budget-review-periods'
import { FinanceField, financeInputClass } from './finance-ui'
import { useFinanceFeedback } from '../hooks/use-finance-feedback'

type Challenge = NonNullable<ReviewSigningChallengeResponseDtoData>
type ConfirmationError = {
  error?: { code?: string; details?: { retryAfterSeconds?: unknown; attemptsLeft?: unknown } }
}

export function useFinanceConfirmation<T>(
  request: (subject: T) => Promise<{ data: Challenge | null }>,
  onRequestError?: (error: unknown) => void
) {
  const { t } = useTranslation('financeReview')
  const feedback = useFinanceFeedback([])
  const [sent, setSent] = useState<{ challenge: Challenge; subject: T }>()
  const [code, setCode] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [codeError, setCodeError] = useState('')
  const [revoked, setRevoked] = useState(false)
  const [noEmail, setNoEmail] = useState(false)
  const [retryUntil, setRetryUntil] = useState(0)
  const [now, setNow] = useState(Date.now)
  const requestLocked = useRef(false)
  const challenge = sent?.challenge
  const expiresAt = challenge ? Date.parse(challenge.expiresAt) : 0
  const resendAt = challenge ? Date.parse(challenge.resendAvailableAt) : 0
  const retryAt = Math.max(retryUntil, resendAt)
  const seconds = (until: number) => Math.max(0, Math.ceil((until - now) / 1000))
  const resendSeconds = seconds(retryAt)
  const expirySeconds = seconds(expiresAt)

  useEffect(() => {
    const finalDeadline = Math.max(expiresAt, retryAt)
    if (finalDeadline <= Date.now()) return
    const timer = window.setInterval(() => {
      const currentTime = Date.now()
      setNow(currentTime)
      if (currentTime >= finalDeadline) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [expiresAt, retryAt])

  const requestCode = useMutation({
    retry: false,
    mutationFn: request,
    onSuccess: (result, subject) => {
      if (!result.data) {
        toast.error(t('confirmation.missingChallenge'), { id: 'finance-confirmation' })
        return
      }
      setNow(Date.now())
      setCode('')
      setAccepted(false)
      setCodeError('')
      setRevoked(false)
      setSent({ subject, challenge: result.data })
    },
    onError: async (error: unknown) => {
      onRequestError?.(error)
      if (isAxiosError<ConfirmationError>(error)) {
        const response = error.response
        if (response?.status === 429) {
          const header = response.headers?.['retry-after']
          const value = header ?? response.data?.error?.details?.retryAfterSeconds
          const numeric = Number(value)
          const currentTime = Date.now()
          const delay = Number.isFinite(numeric) ? numeric : (Date.parse(String(value)) - currentTime) / 1000
          if (delay > 0 && Number.isFinite(delay)) {
            setNow(currentTime)
            setRetryUntil(currentTime + Math.ceil(delay) * 1000)
            return
          }
        }
        if (response?.data?.error?.code === 'CONFIRMATION.NO_LOGIN_EMAIL') {
          setNoEmail(true)
          toast.error(t('confirmation.noEmail'), { id: 'finance-confirmation' })
          return
        }
      }
      await feedback.onError(error)
    },
    onSettled: () => {
      requestLocked.current = false
    }
  })

  function send(subject: T) {
    if (requestLocked.current || noEmail || Math.max(retryUntil, resendAt) > Date.now()) return
    requestLocked.current = true
    requestCode.mutate(subject)
  }

  function verificationFailed(error: unknown) {
    if (!isAxiosError<ConfirmationError>(error)) return
    const { code, details } = error.response?.data?.error ?? {}
    if (code === 'CONFIRMATION.CODE_INVALID') {
      setCode('')
      setCodeError(
        typeof details?.attemptsLeft === 'number'
          ? t('confirmation.invalidAttempts', { count: details.attemptsLeft })
          : t('confirmation.invalidCode')
      )
    }
    if (
      code &&
      [
        'CONFIRMATION.CODE_EXPIRED',
        'CONFIRMATION.CODE_LOCKED',
        'CONFIRMATION.SUBJECT_MISMATCH',
        'CONFIRMATION.STATEMENT_OUTDATED'
      ].includes(code)
    ) {
      setRevoked(true)
      setCode('')
      setCodeError(t(code === 'CONFIRMATION.CODE_LOCKED' ? 'confirmation.locked' : 'confirmation.freshCode'))
    }
    if (code === 'CONFIRMATION.STATEMENT_NOT_ACCEPTED') setAccepted(false)
  }

  return {
    sent,
    code,
    accepted,
    codeError,
    resendSeconds,
    expirySeconds,
    revoked,
    pending: requestCode.isPending,
    requestBlocked: requestCode.isPending || noEmail || resendSeconds > 0,
    proof:
      challenge && accepted && /^\d{6}$/.test(code) && expirySeconds > 0 && !revoked
        ? {
            challengeId: challenge.challengeId,
            code,
            statementVersion: challenge.statement.version,
            statementAccepted: true
          }
        : undefined,
    send,
    setCode: (value: string) => {
      setCode(value.replace(/\D/g, '').slice(0, 6))
      setCodeError('')
    },
    setAccepted,
    reset: () => {
      setSent(undefined)
      setCode('')
      setAccepted(false)
      setCodeError('')
      setRevoked(false)
    },
    verificationFailed
  }
}

export function FinanceConfirmation<T>({
  confirmation,
  disabled,
  onEdit
}: {
  confirmation: ReturnType<typeof useFinanceConfirmation<T>>
  disabled: boolean
  onEdit?: () => void
}) {
  const { t } = useTranslation('financeReview')
  const sent = confirmation.sent
  const resendLabel =
    confirmation.resendSeconds > 0
      ? t('confirmation.wait', { seconds: confirmation.resendSeconds })
      : t('confirmation.resend')
  if (!sent) {
    return confirmation.resendSeconds > 0 ? <p className='text-sm text-muted-foreground'>{resendLabel}</p> : null
  }
  return (
    <section className='space-y-3 rounded-lg border border-border p-3'>
      <p role='status' className='text-sm'>
        {t('confirmation.sentTo', { email: sent.challenge.sentTo })}
      </p>
      <blockquote className='border-s-2 border-border ps-3 text-sm whitespace-pre-wrap'>
        {sent.challenge.statement.text}
      </blockquote>
      <label className='flex min-h-11 items-center gap-2 text-sm'>
        <input
          type='checkbox'
          checked={confirmation.accepted}
          disabled={disabled || confirmation.revoked || confirmation.expirySeconds <= 0}
          onChange={(event) => confirmation.setAccepted(event.target.checked)}
        />
        {t('confirmation.accept')}
      </label>
      <FinanceField label={t('confirmation.code')} error={confirmation.codeError || null}>
        <input
          className={`${financeInputClass} font-mono tabular-nums`}
          type='text'
          inputMode='numeric'
          autoComplete='one-time-code'
          aria-invalid={Boolean(confirmation.codeError) || undefined}
          value={confirmation.code}
          disabled={disabled || confirmation.revoked || confirmation.expirySeconds <= 0}
          onChange={(event) => confirmation.setCode(event.target.value)}
        />
      </FinanceField>
      <div className='flex flex-wrap items-center gap-2'>
        <button
          type='button'
          className={adminButtonClass}
          disabled={disabled || confirmation.requestBlocked}
          onClick={() => confirmation.send(sent.subject)}
        >
          {resendLabel}
        </button>
        {onEdit && (
          <button type='button' className={adminButtonClass} disabled={disabled} onClick={onEdit}>
            {t('confirmation.editTransfer')}
          </button>
        )}
      </div>
      <p className='text-xs text-muted-foreground'>
        {confirmation.expirySeconds > 0
          ? t('confirmation.expires', { seconds: confirmation.expirySeconds })
          : t('confirmation.expired')}
      </p>
    </section>
  )
}
