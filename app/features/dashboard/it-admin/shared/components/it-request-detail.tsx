import { useTranslation } from 'react-i18next'
import { useAccessRequestGet } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { TicketReference } from '~/entities/request/tickets/ticket-reference'
import { RequestReply } from '~/entities/request/tickets/request-reply'
import { RequestRevision } from '~/entities/request/components/request-revision'
import { PlanSwitchSummary } from '~/entities/request/components/plan-switch-summary'
import { RequestFlowSummary } from '~/entities/request/components/request-flow-summary'
import { useSearchParams } from 'react-router'
import { ItQueryState } from './it-query-state'
import { itButtonClass } from './it-form'
import { ItEvidenceFiles } from './it-evidence-files'
import { ItRequestWithdrawal } from './it-request-withdrawal'

export function ItRequestDetail({
  id,
  onBack,
  personal = false
}: {
  id: string
  onBack: () => void
  personal?: boolean
}) {
  const { t } = useTranslation('itAdmin')
  const { t: employee } = useTranslation('employee')
  const [, setParams] = useSearchParams()
  const query = useAccessRequestGet(id, { query: { retry: false } })
  const me = useMeGet()
  const data = !query.isError ? query.data?.data : undefined
  const request = data && 'request' in data ? data.request : undefined
  const owner =
    personal &&
    !me.isError &&
    !me.isFetching &&
    !query.isFetching &&
    me.data?.data?.roles.includes('IT_ADMIN') === true &&
    request?.requester.employeeId === me.data.data.employee.id
  return (
    <section className='space-y-4'>
      <button type='button' className={itButtonClass} onClick={onBack}>
        {t('selfService.back')}
      </button>
      <ItQueryState query={query}>
        {request && (
          <>
            <h1 className='break-words text-xl font-semibold'>
              {request.plan?.applicationName ?? request.proposal?.softwareName ?? t('selfService.detail')}
            </h1>
            <p>{employee(`statuses.${request.state}`, { defaultValue: employee('unknownStatus') })}</p>
            <p className='whitespace-pre-wrap break-words text-sm'>{request.businessReason}</p>
            <TicketReference reference={request.ticketRef} />
            <RequestReply reply={request.latestReply} />
            <RequestFlowSummary request={request} />
            {!personal && <ItEvidenceFiles key={request.id} ownerKind='ACCESS_REQUEST' ownerId={request.id} />}
            <PlanSwitchSummary
              change={request.planSwitch}
              onOpenRevocation={(taskId) => {
                setParams({ tab: 'provisioning', queue: 'tasks', id: taskId })
              }}
            />
            {owner && request.state === 'AWAITING_REQUESTER_REVISION' && (
              <div className='space-y-4'>
                <RequestRevision
                  key={request.id}
                  id={request.id}
                  group={request.type === 'GROUP_GRANT'}
                  departmentId={request.department.id}
                  termMonths={request.termMonths}
                  request={request}
                  onOpenRequest={(requestId) => setParams({ tab: 'provisioning', requestContextId: requestId })}
                />
                <ItRequestWithdrawal
                  id={request.id}
                  onWithdrawn={() => setParams({ tab: 'personal-software-request' })}
                />
              </div>
            )}
          </>
        )}
      </ItQueryState>
    </section>
  )
}
