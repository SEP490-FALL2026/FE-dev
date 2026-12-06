import { useTranslation } from 'react-i18next'
import type { AccessRequestResponseDtoDataRequest } from '~/shared/api/generated/model/access-requests/accessRequestResponseDtoDataRequest'
import { RequestFlowSummary } from '~/entities/request/components/request-flow-summary'
import { EmployeeMoney } from '../../shared/components/employee-money'

export function EmployeeRequestSpend({ request }: { request: AccessRequestResponseDtoDataRequest }) {
  const { t: translate } = useTranslation('requestFlow')
  const spend = request.spend
  return (
    <div className='space-y-4'>
      <RequestFlowSummary request={request} />
      {spend?.reserveDraw && spend.reserveDrawCap && (
        <dl className='grid gap-4 text-sm sm:grid-cols-2'>
          <div className='min-w-0'>
            <dt className='text-muted-foreground'>{translate('reserveDraw')}</dt>
            <dd className='mt-1 text-right [overflow-wrap:anywhere]'>
              <EmployeeMoney value={spend.reserveDraw} />
            </dd>
          </div>
          <div className='min-w-0'>
            <dt className='text-muted-foreground'>{translate('reserveDrawCap')}</dt>
            <dd className='mt-1 text-right [overflow-wrap:anywhere]'>
              <EmployeeMoney value={spend.reserveDrawCap} />
            </dd>
          </div>
        </dl>
      )}
    </div>
  )
}
