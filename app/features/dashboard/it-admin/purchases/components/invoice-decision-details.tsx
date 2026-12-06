import { useTranslation } from 'react-i18next'
import type { PurchaseInvoiceResponseDtoData } from '~/shared/api/generated/model/purchase-invoices'
import { useItFormat } from '../../shared/hooks/use-it-format'

export function InvoiceDecisionDetails({ invoice }: { invoice: NonNullable<PurchaseInvoiceResponseDtoData> }) {
  const { t } = useTranslation('itInvoices')
  const { formatDate, formatDateTime } = useItFormat()
  const { confirmation, returned, confirmDueOn, confirmOverdue } = invoice
  const decision = confirmation ?? returned
  const reason = returned?.reason ?? invoice.returnReason
  if (!decision && !reason && !confirmDueOn) return null
  return (
    <section className='space-y-3 rounded-lg border border-border p-4 text-sm'>
      <h2 className='font-semibold'>{t('decision.title')}</h2>
      {confirmDueOn && (
        <p className={confirmOverdue ? 'text-warning-ink' : 'text-muted-foreground'}>
          {t(confirmOverdue ? 'decision.overdueOn' : 'decision.dueOn', { date: formatDate(confirmDueOn) })}
        </p>
      )}
      {decision && (
        <div className='space-y-1'>
          <p>
            {t(confirmation ? 'decision.confirmedBy' : 'decision.returnedBy', {
              name: decision.by.fullName || decision.by.employeeCode,
              code: decision.by.employeeCode,
              date: formatDateTime(decision.at)
            })}
          </p>
          {!decision.snapshot && <p className='text-muted-foreground'>{t('decision.legacy')}</p>}
          {confirmation?.verifiedVia === 'EMAIL_OTP' && (
            <p className='text-muted-foreground'>
              {confirmation.verifiedEmail
                ? t('decision.verifiedEmail', { email: confirmation.verifiedEmail })
                : t('decision.verifiedOtp')}
            </p>
          )}
          {confirmation?.statement && (
            <blockquote className='border-s-2 border-border ps-3 whitespace-pre-wrap'>
              {confirmation.statement}
            </blockquote>
          )}
          {confirmation?.statementVersion && (
            <p className='text-muted-foreground'>
              {t('decision.statementVersion', { version: confirmation.statementVersion })}
            </p>
          )}
        </div>
      )}
      {reason && (
        <div>
          <h3 className='font-medium'>{t('returnReason')}</h3>
          <p className='whitespace-pre-wrap'>{reason}</p>
        </div>
      )}
    </section>
  )
}
