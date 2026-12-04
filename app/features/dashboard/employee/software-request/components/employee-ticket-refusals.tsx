import axios from 'axios'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { ErrorEnvelopeDto } from '~/shared/api/generated/model'

export function EmployeeTicketRefusals({ error }: { error: unknown }) {
  const { t } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  if (!axios.isAxiosError<ErrorEnvelopeDto>(error)) return null
  const items = error.response?.data.error?.details?.items
  if (!Array.isArray(items)) return null
  return (
    <div className='space-y-3'>
      {items.map((item: unknown) => {
        if (
          !item ||
          typeof item !== 'object' ||
          !('position' in item) ||
          !('reason' in item) ||
          typeof item.position !== 'number' ||
          typeof item.reason !== 'string'
        )
          return null
        const openId = 'openRequestId' in item ? item.openRequestId : undefined
        return (
          <div key={item.position} className='space-y-1 text-sm'>
            <p role='alert' className='text-danger-ink'>
              {t('multipleSoftware.item', { position: item.position })}:{' '}
              {flow(`ticket.refused.${item.reason}`, { defaultValue: flow('ticket.error') })}
            </p>
            {typeof openId === 'string' && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(openId) && (
              <Link
                className='inline-flex min-h-11 items-center text-primary-ink underline underline-offset-4'
                to={{ search: new URLSearchParams({ tab: 'request-detail', id: openId }).toString() }}
              >
                {flow('openRequest')}
              </Link>
            )}
          </div>
        )
      })}
    </div>
  )
}
