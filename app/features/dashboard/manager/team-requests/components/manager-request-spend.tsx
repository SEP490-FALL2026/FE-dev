import type { AccessRequestResponseDtoDataRequest } from '~/shared/api/generated/model/access-requests/accessRequestResponseDtoDataRequest'
import { RequestFlowSummary } from '~/entities/request/components/request-flow-summary'
import { RequestReserveAmounts } from '~/entities/request/components/request-reserve-amounts'

export function ManagerRequestSpend({ request }: { request: AccessRequestResponseDtoDataRequest }) {
  return (
    <div className='space-y-4'>
      <RequestFlowSummary request={request} />
      <RequestReserveAmounts amounts={request.spend} />
    </div>
  )
}
