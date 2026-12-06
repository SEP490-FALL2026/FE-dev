import { useTranslation } from 'react-i18next'
import type { PreviewResponseDtoDataPreviewCostEstimate } from '~/shared/api/generated/model/access-requests/previewResponseDtoDataPreviewCostEstimate'
import { REQUEST_COST_BASIS } from '../enums/request-cost-basis'
import { RequestMoney } from './request-money'

export function RequestCostEstimate({
  estimate,
  showTotal = false
}: {
  estimate: PreviewResponseDtoDataPreviewCostEstimate
  showTotal?: boolean
}) {
  const { t: translate } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  const basis = estimate?.basis
  const hasPrice = basis === REQUEST_COST_BASIS.PROFILE || basis === REQUEST_COST_BASIS.NO_PROFILE
  const label =
    basis === REQUEST_COST_BASIS.NO_PRICE
      ? flow('costBasis.NO_PRICE')
      : basis === REQUEST_COST_BASIS.NOT_APPLICABLE
        ? flow('costBasis.NOT_APPLICABLE')
        : flow('unknown')

  return (
    <div className='min-w-0 space-y-2'>
      <dl className={`grid gap-4 text-sm ${showTotal && hasPrice ? 'sm:grid-cols-2' : ''}`}>
        <div className='flex min-w-0 flex-wrap items-baseline justify-between gap-3'>
          <dt className='text-muted-foreground'>{translate('estimatedCost')}</dt>
          <dd className='min-w-0 text-right [overflow-wrap:anywhere]'>
            {hasPrice ? <RequestMoney value={estimate.estimatedCost} /> : label}
          </dd>
        </div>
        {showTotal && hasPrice && (
          <div className='flex min-w-0 flex-wrap items-baseline justify-between gap-3'>
            <dt className='text-muted-foreground'>{translate('assessment.totalPayable')}</dt>
            <dd className='min-w-0 text-right [overflow-wrap:anywhere]'>
              <RequestMoney value={estimate.totalPayable} />
            </dd>
          </div>
        )}
      </dl>
      {basis === REQUEST_COST_BASIS.NO_PROFILE && (
        <p className='text-sm text-muted-foreground'>{flow('costBasis.NO_PROFILE')}</p>
      )}
    </div>
  )
}
