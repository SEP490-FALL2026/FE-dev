import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { PurchaseInvoiceSigningChallengeResponseDtoData } from '~/shared/api/generated/model/purchase-invoices'
import {
  getPurchaseInvoiceGetQueryKey,
  getPurchaseInvoiceListQueryKey,
  getPurchaseInvoiceReconciliationGetQueryKey,
  usePurchaseInvoiceConfirm,
  usePurchaseInvoiceConfirmationChallengeCreate
} from '~/shared/api/generated/operations/purchase-invoices'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { FinanceButton, FinanceField, financeInputClass } from '../../shared/components/finance-ui'
import { useFinanceRetry } from '../../shared/hooks/use-finance-retry'
import { purchaseErrorCode, usePurchasesFeedback } from '../hooks/use-purchases-feedback'

const invalidatedCodes = new Set([
  'PURCHASE_INVOICE.SIGNING_CODE_EXPIRED',
  'PURCHASE_INVOICE.SIGNING_CODE_LOCKED',
  'PURCHASE_INVOICE.STATEMENT_OUTDATED'
])

export function PurchaseInvoiceSignDialog({
  id,
  number,
  spend,
  month,
  exception,
  onClose
}: {
  id: string
  number: string
  spend: string
  month: string
  exception: boolean
  onClose: () => void
}) {
  const { t: translate } = useTranslation('financePurchases')
  const [challenge, setChallenge] = useState<PurchaseInvoiceSigningChallengeResponseDtoData>(null)
  const [code, setCode] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [invalidated, setInvalidated] = useState(false)
  const [now, setNow] = useState(Date.now)
  const retrySeconds = useFinanceRetry()
  useEffect(() => {
    if (!challenge) return
    const lastDeadline = Math.max(Date.parse(challenge.expiresAt), Date.parse(challenge.resendAvailableAt))
    const timer = window.setInterval(() => {
      const currentTime = Date.now()
      setNow(currentTime)
      if (currentTime >= lastDeadline) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [challenge])

  const feedback = usePurchasesFeedback(
    [
      getPurchaseInvoiceGetQueryKey(id),
      getPurchaseInvoiceListQueryKey(),
      getPurchaseInvoiceReconciliationGetQueryKey(id)
    ],
    onClose
  )
  const send = usePurchaseInvoiceConfirmationChallengeCreate({
    mutation: {
      retry: false,
      onSuccess: ({ data }) => {
        setChallenge(data)
        setCode('')
        setAccepted(false)
        setInvalidated(false)
        setNow(Date.now())
      },
      onError: feedback.onError
    }
  })
  const confirm = usePurchaseInvoiceConfirm({
    mutation: {
      ...feedback,
      retry: false,
      onError: (error) => {
        if (invalidatedCodes.has(purchaseErrorCode(error))) setInvalidated(true)
        return feedback.onError(error)
      }
    }
  })
  const resendAt = challenge ? Date.parse(challenge.resendAvailableAt) : 0
  const waitSeconds = Math.max(retrySeconds, Math.ceil((resendAt - now) / 1000), 0)
  const expiresAt = challenge ? Date.parse(challenge.expiresAt) : 0
  const expired = Boolean(challenge && now >= expiresAt)
  const pending = send.isPending || confirm.isPending
  const ready = Boolean(challenge && !expired && !invalidated && accepted && /^\d{6}$/.test(code))

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!challenge || !ready || pending || retrySeconds > 0 || Date.now() >= expiresAt) return
    confirm.mutate({
      id,
      data: {
        challengeId: challenge.challengeId,
        code,
        statementVersion: challenge.statement.version,
        statementAccepted: true
      }
    })
  }

  return (
    <AdminFormDialog
      title={translate('invoice.signTitle', { number })}
      pending={pending}
      submitLabel={translate('invoice.signSubmit')}
      submitDisabled={!ready}
      onClose={onClose}
      onSubmit={submit}
    >
      <p className='text-sm'>{translate('invoice.signBody', { spend, month })}</p>
      {exception && (
        <p role='status' className='text-sm text-warning-ink'>
          {translate('invoice.exceptionWarning')}
        </p>
      )}
      <div className='flex flex-wrap items-center gap-3'>
        <FinanceButton
          pending={send.isPending}
          disabled={pending || waitSeconds > 0}
          onClick={() => {
            if (!pending && !retrySeconds && Date.now() >= resendAt) send.mutate({ id })
          }}
        >
          {translate(challenge ? 'invoice.resendCode' : 'invoice.sendCode')}
          {waitSeconds > 0 && ` (${waitSeconds}s)`}
        </FinanceButton>
        {challenge && (
          <p role='status' className='text-sm text-muted-foreground'>
            {translate('invoice.codeSentTo', { email: challenge.sentTo })}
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
              disabled={pending || expired || invalidated}
              onChange={(event) => setAccepted(event.target.checked)}
            />
            <span className='whitespace-pre-wrap break-words'>{challenge.statement.text}</span>
          </label>
          <FinanceField label={translate('invoice.emailCode')} required>
            <input
              className={financeInputClass}
              inputMode='numeric'
              autoComplete='one-time-code'
              value={code}
              disabled={pending || expired || invalidated}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </FinanceField>
          {expired && (
            <p role='status' className='text-sm text-warning-ink'>
              {translate('invoice.codeExpired')}
            </p>
          )}
        </>
      )}
    </AdminFormDialog>
  )
}
