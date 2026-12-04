import axios from 'axios'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { PLAN_SWITCH_ERROR } from '../enums/plan-switch-error'
import type { ErrorEnvelopeDto } from '~/shared/api/generated/model'

export function PlanSwitchRecovery({
  error,
  context,
  planId,
  requestTab = 'request-detail'
}: {
  error: unknown
  context: 'submit' | 'draft' | 'resubmit'
  planId?: string
  requestTab?: 'request-detail' | 'request-approval'
}) {
  const { t: translate } = useTranslation('requestFlow')
  if (!axios.isAxiosError<ErrorEnvelopeDto>(error)) return null
  const code: unknown = error.response?.data?.error?.code
  const details: Record<string, unknown> = error.response?.data?.error?.details ?? {}
  const requestId = details.requestId
  const pending =
    code === PLAN_SWITCH_ERROR.OTHER_PLAN_REQUEST_OPEN ||
    code === PLAN_SWITCH_ERROR.SOURCE_BUSY ||
    code === PLAN_SWITCH_ERROR.RENEWAL_PENDING
  const replace = code === PLAN_SWITCH_ERROR.HOLDS_OTHER_PLAN || code === PLAN_SWITCH_ERROR.SOURCE_INVALID
  if (!pending && !replace) return null
  return (
    <div className='space-y-2 text-sm'>
      {replace && <p className='text-muted-foreground'>{translate(`planSwitch.recovery.${context}`)}</p>}
      {replace && context === 'draft' && planId && (
        <Link
          className='inline-flex min-h-11 items-center text-primary-ink underline underline-offset-4'
          to={{ search: new URLSearchParams({ tab: 'create-request', mode: 'individual', planId }).toString() }}
        >
          {translate('planSwitch.newRequest')}
        </Link>
      )}
      {pending && typeof requestId === 'string' && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(requestId) && (
        <Link
          className='inline-flex min-h-11 items-center text-primary-ink underline underline-offset-4'
          to={{ search: new URLSearchParams({ tab: requestTab, id: requestId }).toString() }}
        >
          {translate('openRequest')}
        </Link>
      )}
    </div>
  )
}
