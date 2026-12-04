import { useTranslation } from 'react-i18next'
import type { AccessRequestResponseDtoDataRequest } from '~/shared/api/generated/model/access-requests/accessRequestResponseDtoDataRequest'
import { REQUEST_LIMIT_EXEMPTION } from '../enums/request-limit-exemption'
import { REQUEST_WAITING_REASON } from '../enums/request-waiting-reason'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'

export function RequestFlowSummary({ request }: { request: AccessRequestResponseDtoDataRequest }) {
  const { t: translate, i18n } = useTranslation('requestFlow')
  const { formatDate } = useWorkspaceFormat()
  const vendorCharge = request.vendorChargeUntilRenewal
  const hasContent =
    !!request.spend ||
    request.needStep.waitingReason === REQUEST_WAITING_REASON.NO_DEPARTMENT_HEAD ||
    request.limitExemption === REQUEST_LIMIT_EXEMPTION.TRANSFER_GRACE ||
    !!request.cancellation ||
    !!vendorCharge
  if (!hasContent) return null
  return (
    <section className='space-y-3 border-t border-border/60 pt-4'>
      {vendorCharge && (
        <dl className='text-sm'>
          <dt className='text-xs text-muted-foreground'>
            {translate('vendorChargeUntilRenewal', { date: formatDate(vendorCharge.until) })}
          </dt>
          <dd className='text-right font-mono tabular-nums'>
            {formatDecimalMoney(vendorCharge.amount, i18n.resolvedLanguage === 'en' ? 'en-US' : 'vi-VN') ??
              translate('unknown')}
          </dd>
        </dl>
      )}
      {request.spend && (
        <dl className='text-sm'>
          <dt className='text-xs text-muted-foreground'>{translate('stage')}</dt>
          <dd>{translate(request.spend.stage, { defaultValue: translate('unknown') })}</dd>
        </dl>
      )}
      {request.spend?.blockedReasons.map((reason) => (
        <p key={reason} className='text-sm text-warning-ink'>
          {translate(reason, { defaultValue: translate('unknown') })}
        </p>
      ))}
      {request.spend?.refusalReason && (
        <p className='text-sm whitespace-pre-wrap [overflow-wrap:anywhere]'>{request.spend.refusalReason}</p>
      )}
      {request.needStep.waitingReason === REQUEST_WAITING_REASON.NO_DEPARTMENT_HEAD && (
        <p role='status' className='text-sm text-warning-ink'>
          {translate('personnel.waitingHead')}
        </p>
      )}
      {request.limitExemption === REQUEST_LIMIT_EXEMPTION.TRANSFER_GRACE && (
        <p className='text-sm text-primary-ink'>{translate('personnel.exemption')}</p>
      )}
      {request.cancellation && (
        <div className='space-y-1 text-sm'>
          <h3 className='font-medium'>{translate('personnel.cancellation')}</h3>
          <p>{translate(`personnel.${request.cancellation.cause}`, { defaultValue: translate('unknown') })}</p>
          <p className='text-xs text-muted-foreground'>
            {request.cancellation.cancelledBy?.fullName ?? translate('personnel.system')}
          </p>
          {request.cancellation.note && (
            <p className='whitespace-pre-wrap [overflow-wrap:anywhere]'>{request.cancellation.note}</p>
          )}
        </div>
      )}
    </section>
  )
}
