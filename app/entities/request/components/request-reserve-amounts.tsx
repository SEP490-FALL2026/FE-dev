import { useTranslation } from 'react-i18next'
import type { AccessRequestResponseDtoDataRequest } from '~/shared/api/generated/model/access-requests/accessRequestResponseDtoDataRequest'
import { RequestMoney } from './request-money'

type ReserveAmounts = Pick<NonNullable<AccessRequestResponseDtoDataRequest['spend']>, 'reserveDraw' | 'reserveDrawCap'>

/** Both figures are supplied together by the server; never derive the department's reserve from the cap. */
export function RequestReserveAmounts({
  amounts,
  compact = false
}: {
  amounts?: ReserveAmounts | null
  compact?: boolean
}) {
  const { t: translate } = useTranslation('requestFlow')
  if (!amounts?.reserveDraw || !amounts.reserveDrawCap) return null
  return (
    <dl className={compact ? 'grid min-w-0 gap-2 text-xs' : 'grid min-w-0 gap-4 text-sm sm:grid-cols-2'}>
      {(['reserveDraw', 'reserveDrawCap'] as const).map((field) => (
        <div key={field} className='min-w-0'>
          <dt className='text-muted-foreground'>{translate(field)}</dt>
          <dd className='mt-1 text-right [overflow-wrap:anywhere]'>
            <RequestMoney value={amounts[field]} />
          </dd>
        </div>
      ))}
    </dl>
  )
}
