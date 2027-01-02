import { ACCESS_REQUEST_ROUTING } from '~/entities/request/enums/access-request-routing'
import type { ReactNode } from 'react'
import { Boxes } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { AccessRequestResponseDtoDataRequest } from '~/shared/api/generated/model/access-requests'
import { RequestReply } from '~/entities/request/tickets/request-reply'
import { requestTermLabel } from '~/entities/request/term-months'
import { useDashboardFormat } from '../../../dashboard-ui'
import { EmployeeStatus } from '../../shared/components/employee-api-ui'
import { EmployeeMoney } from '../../shared/components/employee-money'
import { EmployeeRequestSpend } from './employee-request-spend'
import { RequestPlanSwitch } from '~/entities/request/components/request-plan-switch'

export function EmployeeTicketSoftwareItem({
  request,
  children
}: {
  request: AccessRequestResponseDtoDataRequest
  children: ReactNode
}) {
  const { t } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  const { formatDate } = useDashboardFormat()
  const name = request.plan?.applicationName ?? t('requestDetail')
  return (
    <article className='min-w-0 space-y-4 rounded-xl border border-border/60 bg-surface p-4 sm:p-5'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-3'>
          <span
            aria-hidden
            className='grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-ink'
          >
            <Boxes strokeWidth={1.5} className='size-5' />
          </span>
          <div className='min-w-0'>
            <h3 className='font-semibold [overflow-wrap:anywhere]'>{name}</h3>
            <p className='text-sm text-muted-foreground [overflow-wrap:anywhere]'>
              {request.plan?.planName ?? t('noValue')}
            </p>
          </div>
        </div>
        <EmployeeStatus value={request.state} />
      </div>
      <dl className='grid gap-4 text-sm sm:grid-cols-2 xl:grid-cols-4'>
        <div className='min-w-0'>
          <dt className='text-xs text-muted-foreground'>{t('estimatedCost')}</dt>
          <dd className='mt-1 font-medium [overflow-wrap:anywhere]'>
            <EmployeeMoney value={request.pricing.status === 'PRICED' ? request.pricing.amount : null} />
          </dd>
        </div>
        <div>
          <dt className='text-xs text-muted-foreground'>{flow('termMonths')}</dt>
          <dd className='mt-1 font-medium'>{requestTermLabel(request, flow, formatDate)}</dd>
        </div>
        <div>
          <dt className='text-xs text-muted-foreground'>{t('beneficiary')}</dt>
          <dd className='mt-1 font-medium [overflow-wrap:anywhere]'>
            {request.beneficiary?.fullName ?? t('requestList.recipientInDetails')}
          </dd>
        </div>
        {request.routing.mode === ACCESS_REQUEST_ROUTING.VIA_HEAD && (
          <div>
            <dt className='text-xs text-muted-foreground'>{t('currentAssignee')}</dt>
            <dd className='mt-1 font-medium [overflow-wrap:anywhere]'>
              {request.needStep.assignee?.fullName ?? t('awaitingAssignment')}
            </dd>
          </div>
        )}
      </dl>
      <RequestReply reply={request.latestReply} />
      <RequestPlanSwitch value={request.planSwitch} />
      <EmployeeRequestSpend request={request} />
      {children}
    </article>
  )
}
