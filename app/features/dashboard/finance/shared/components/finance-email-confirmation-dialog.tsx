import { useMutation } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { ErrorEnvelopeDto } from '~/shared/api/generated/model'
import type { ErrorType } from '~/shared/api/mutator/custom-axios'
import type { ReviewSigningChallengeResponseDtoData as Challenge } from '~/shared/api/generated/model/budget-review-periods'
import { localizedErrorMessage } from '~/shared/api/localized-messages'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { FinanceButton, FinanceField, financeInputClass } from './finance-ui'
import { useFinanceRetry } from '../hooks/use-finance-retry'

const invalidChallengeCodes = new Set([
  'CONFIRMATION.CODE_EXPIRED',
  'CONFIRMATION.CODE_LOCKED',
  'CONFIRMATION.STATEMENT_OUTDATED',
  'CONFIRMATION.SUBJECT_MISMATCH'
])

export interface FinanceEmailConfirmation {
  challengeId: string
  code: string
  statementVersion: string
  statementAccepted: true
}

export function FinanceEmailConfirmationDialog({
  title,
  submitLabel,
  requestCode,
  confirm,
  onSuccess,
  onError,
  onClose,
  blocked = false,
  children
}: {
  title: string
  submitLabel: string
  requestCode: () => Promise<{ data: Challenge }>
  confirm: (data: FinanceEmailConfirmation) => Promise<unknown>
  onSuccess: (response: unknown) => Promise<void>
  onError: (error: ErrorType<ErrorEnvelopeDto>, stage: 'send' | 'confirm') => Promise<void>
  onClose: () => void
  blocked?: boolean
  children: ReactNode
}) {
  const { t: translate } = useTranslation('financeReview')

  const [challenge, setChallenge] = useState<Challenge>(null)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [invalidated, setInvalidated] = useState(false)
  const [noEmail, setNoEmail] = useState(false)
  const [now, setNow] = useState(Date.now)
  const [localRetryUntil, setLocalRetryUntil] = useState(0)
  const retrySeconds = useFinanceRetry()
  const expiresAt = challenge ? Date.parse(challenge.expiresAt) : 0
  const resendAt = Math.max(challenge ? Date.parse(challenge.resendAvailableAt) : 0, localRetryUntil)
  const deadline = Math.max(expiresAt, resendAt)
  useEffect(() => {
    if (deadline <= Date.now()) return
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= deadline) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [deadline])

  const send = useMutation<{ data: Challenge }, ErrorType<ErrorEnvelopeDto>, void>({
    mutationFn: requestCode,

    retry: false,
    onSuccess: ({ data }) => {
      setChallenge(data)
      setCode('')
      setCodeError(null)
      setAccepted(false)
      setInvalidated(false)
      setLocalRetryUntil(0)
      setNow(Date.now())
    },
    onError: (error) => {
      const response = error.response
      if (response?.data?.error?.code === 'CONFIRMATION.NO_LOGIN_EMAIL') setNoEmail(true)
      if (response?.status !== 429 || response.data?.error?.code !== 'CONFIRMATION.RATE_LIMITED') {
        return onError(error, 'send')
      }
      // The limit is on sending new codes. An existing code can still be used to sign.
      const retryAfter = response.headers['retry-after'] ?? response.data.error.details?.retryAfterSeconds
      const timestamp = Date.now()
      const numericDelay = Number(retryAfter)
      const delay = Number.isFinite(numericDelay) ? numericDelay : (Date.parse(String(retryAfter)) - timestamp) / 1000
      setNow(timestamp)
      setLocalRetryUntil(timestamp + (Number.isFinite(delay) && delay > 0 ? delay : 60) * 1000)
      toast.error(localizedErrorMessage(error) ?? translate('periods.email.rateLimited'), { id: 'finance-write' })
    }
  })
  const sign = useMutation<unknown, ErrorType<ErrorEnvelopeDto>, FinanceEmailConfirmation>({
    mutationFn: confirm,
    onSuccess,

    retry: false,
    onError: (error) => {
      const failure = error.response?.data?.error
      if (failure?.code === 'CONFIRMATION.STATEMENT_NOT_ACCEPTED') setAccepted(false)
      if (failure?.code && invalidChallengeCodes.has(failure.code)) setInvalidated(true)
      if (failure?.code === 'CONFIRMATION.CODE_INVALID') {
        const attempts = failure.details?.attemptsLeft
        setCode('')
        setCodeError(
          typeof attempts === 'number'
            ? translate('periods.email.invalidAttempts', { attempts })
            : translate('periods.email.invalid')
        )
      }
      return onError(error, 'confirm')
    }
  })
  const pending = send.isPending || sign.isPending
  const waitSeconds = Math.max(retrySeconds, Math.ceil((resendAt - now) / 1000), 0)
  const expired = Boolean(challenge && now >= expiresAt)
  const ready = Boolean(challenge && !expired && !invalidated && accepted && /^\d{6}$/.test(code))

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!challenge || !ready || pending || blocked || Date.now() >= expiresAt) return
    sign.mutate({
      challengeId: challenge.challengeId,
      code,
      statementVersion: challenge.statement.version,
      statementAccepted: true
    })
  }

  return (
    <AdminFormDialog
      title={title}
      pending={pending}
      submitLabel={submitLabel}
      submitDisabled={!ready || blocked}
      onClose={onClose}
      onSubmit={submit}
    >
      {children}
      <div className='flex flex-wrap items-center gap-3'>
        <FinanceButton
          pending={send.isPending}
          disabled={pending || blocked || noEmail || waitSeconds > 0}
          onClick={() => {
            if (!pending && !blocked && !noEmail && !retrySeconds && Date.now() >= resendAt) send.mutate()
          }}
        >
          {translate(challenge ? 'periods.email.resend' : 'periods.email.send')}
          {waitSeconds > 0 && ` (${waitSeconds}s)`}
        </FinanceButton>
        {challenge && (
          <p role='status' className='text-sm text-muted-foreground'>
            {translate('periods.email.sentTo', { email: challenge.sentTo })}
          </p>
        )}
      </div>
      {challenge && (
        <>
          <label className='flex items-start gap-2 text-sm'>
            <input
              type='checkbox'
              className='mt-0.5 size-4 shrink-0 accent-primary'
              checked={accepted}
              disabled={expired || invalidated}
              onChange={(event) => setAccepted(event.target.checked)}
            />
            <span className='whitespace-pre-wrap break-words'>{challenge.statement.text}</span>
          </label>
          <FinanceField label={translate('periods.email.code')} error={codeError} required>
            <input
              className={financeInputClass}
              inputMode='numeric'
              autoComplete='one-time-code'
              value={code}
              disabled={expired || invalidated}
              aria-invalid={codeError ? true : undefined}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                setCodeError(null)
              }}
            />
          </FinanceField>
          {(expired || invalidated) && (
            <p role='status' className='text-sm text-warning-ink'>
              {translate('periods.email.newCode')}
            </p>
          )}
        </>
      )}
    </AdminFormDialog>
  )
}
