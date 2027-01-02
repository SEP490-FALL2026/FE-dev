import { ACCESS_REQUEST_ROUTING } from '~/entities/request/enums/access-request-routing'
import { ACCESS_REQUEST_STATE } from '~/entities/request/enums/access-request-state'
import {
  ArrowLeft,
  Boxes,
  Building2,
  Calendar,
  Clock,
  FileText,
  Layers,
  UserCheck,
  UserRound,
  XCircle
} from 'lucide-react'
import { EmployeePageHeader } from '../../shared/components/employee-page-header'
import { useTranslation } from 'react-i18next'
import { useAccessRequestGet } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { useDashboardFormat } from '../../../dashboard-ui'
import {
  EmployeeButton,
  EmployeeQueryState,
  EmployeeSection,
  EmployeeStatus
} from '../../shared/components/employee-api-ui'
import { EmployeeRequestWithdrawal } from '../components/employee-request-withdrawal'
import { canRequesterWithdraw } from '~/entities/request/enums/withdrawal'
import { REQUEST_TYPE } from '../enums/request-actions'
import { LiveRequestLines } from '../components/live-request-lines'
import { LiveRequestTimings } from '../components/live-request-timings'
import { EmployeeMoney } from '../../shared/components/employee-money'
import { EmployeeRequestSpend } from '../components/employee-request-spend'
import { RequestHistoryDisclosure } from '~/entities/request/components/request-history-disclosure'
import { requestTermLabel } from '~/entities/request/term-months'
import { RequestRevision } from '~/entities/request/components/request-revision'
import { RequestPlanSwitch } from '~/entities/request/components/request-plan-switch'
import { RequestReply } from '~/entities/request/tickets/request-reply'
import { EmployeeTicketRequestDetail } from '../components/employee-ticket-request-detail'

type RequestDetailProps = {
  id: string
  employeeId?: string
  canRequest?: boolean
  onBack: () => void
  ticketId?: string
}

export function EmployeeLiveRequestDetail(props: RequestDetailProps) {
  const query = useAccessRequestGet(props.id, { query: { enabled: !!props.id && !props.ticketId } })
  const data = !query.isError ? query.data?.data : undefined
  const request = data && 'request' in data ? data.request : undefined
  const ticketId = props.ticketId ?? request?.ticketRef?.id
  if (ticketId)
    return (
      <EmployeeTicketRequestDetail
        key={ticketId}
        id={ticketId}
        itemCount={request?.ticketRef?.itemCount}
        employeeId={props.employeeId}
        canRequest={props.canRequest}
        onBack={props.onBack}
        renderItem={(id) => <EmployeeSingleRequestDetail {...props} id={id} embedded />}
      />
    )
  if (!request && (query.isPending || query.isError)) return <EmployeeQueryState query={query} />
  return <EmployeeSingleRequestDetail {...props} />
}

function EmployeeSingleRequestDetail({
  id,
  employeeId,
  canRequest = true,
  onBack,
  embedded = false
}: RequestDetailProps & { embedded?: boolean }) {
  const { t: translate } = useTranslation('employee')
  const { formatDateTime, formatNumber, formatDate } = useDashboardFormat()
  const { t: flow } = useTranslation('requestFlow')
  const query = useAccessRequestGet(id, { query: { enabled: !!id } })
  const result = !query.isError ? query.data?.data : undefined
  const request = result && 'request' in result ? result.request : undefined
  const draft = result && 'draft' in result ? result.draft : undefined

  const softwareTitle = request?.plan?.applicationName ?? translate('redesign.requestSummary')
  const planSubtitle = request?.plan?.planName ?? translate('redesign.softwareDetails')

  if (embedded) {
    if (!request || !canRequest || request.requester.employeeId !== employeeId) return null
    const canWithdraw = canRequesterWithdraw(request)
    const canRevise = request.state === ACCESS_REQUEST_STATE.AWAITING_REQUESTER_REVISION
    if (!canWithdraw && !canRevise) return null
    return (
      <div className='space-y-3 border-t border-border/60 pt-4'>
        {canRevise && (
          <RequestRevision
            planSwitchRecovery
            request={request}
            departmentId={request.department.id}
            id={id}
            group={false}
            termMonths={request.termMonths}
          />
        )}
        {canWithdraw && (
          <div className='flex justify-end'>
            <EmployeeRequestWithdrawal id={id} />
          </div>
        )}
      </div>
    )
  }

  return (
    <div className='space-y-6'>
      {!embedded && (
        <EmployeePageHeader
          title={translate('requestDetail')}
          icon={FileText}
          actions={
            <EmployeeButton onClick={onBack}>
              <ArrowLeft aria-hidden strokeWidth={1.5} className='size-4' />
              {translate('back')}
            </EmployeeButton>
          }
        />
      )}
      {request && !embedded && <LiveRequestTimings id={id} state={request.state} routingMode={request.routing.mode} />}
      {request && !embedded && <RequestReply reply={request.latestReply} />}
      <div className='space-y-6'>
        <div className='space-y-6'>
          <EmployeeSection title={translate(embedded ? 'requestBundle.itemDetails' : 'redesign.requestSummary')}>
            <EmployeeQueryState query={query} empty={!request && !draft} />
            {draft && (
              <div className='space-y-3'>
                <h2 className='font-semibold'>{translate('drafts')}</h2>
                <EmployeeStatus value={draft.kind} />
                <EmployeeButton onClick={onBack}>{translate('drafts')}</EmployeeButton>
              </div>
            )}
            {request && (
              <div className='space-y-5'>
                {/* Rejection Alert Callout */}
                {request.needDecision?.reason && (
                  <div
                    role='alert'
                    className='flex items-start gap-3.5 rounded-xl border border-danger/30 bg-danger/10 p-4 text-danger-ink'
                  >
                    <XCircle strokeWidth={1.5} className='mt-0.5 size-5 shrink-0 text-danger' />
                    <div className='min-w-0 flex-1 space-y-1'>
                      <h3 className='text-sm font-semibold'>{translate('rejectionReason')}</h3>
                      <p className='text-sm leading-relaxed [overflow-wrap:anywhere]'>{request.needDecision.reason}</p>
                      {request.needStep.assignee && (
                        <p className='text-xs text-muted-foreground'>
                          {translate('currentAssignee')}: {request.needStep.assignee.fullName}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Software Spotlight Banner */}
                {!embedded && (
                  <>
                    <div className='flex items-center gap-3.5 rounded-xl border border-border/60 bg-surface-subtle/50 p-4'>
                      <span
                        aria-hidden='true'
                        className='grid size-12 shrink-0 place-items-center rounded-xl border border-primary/20 bg-primary-soft text-primary-ink'
                      >
                        <Boxes strokeWidth={1.5} className='size-6' />
                      </span>
                      <div className='min-w-0 flex-1'>
                        <div className='flex flex-wrap items-center gap-2'>
                          <h2 className='truncate text-lg font-bold text-foreground' title={softwareTitle}>
                            {softwareTitle}
                          </h2>
                          <EmployeeStatus value={request.state} />
                        </div>
                        <p className='truncate text-xs text-muted-foreground' title={planSubtitle}>
                          {planSubtitle}
                        </p>
                      </div>
                    </div>

                    {/* Scope & Financial Metrics Strip */}
                    <div className='grid grid-cols-2 gap-3 sm:grid-cols-3'>
                      <div className='rounded-xl border border-border/60 bg-surface p-3.5'>
                        <dt className='text-xs font-medium text-muted-foreground'>{translate('estimatedCost')}</dt>
                        <dd className='mt-1 font-mono text-base font-bold tabular-nums text-foreground'>
                          <EmployeeMoney value={request.pricing.amount} />
                        </dd>
                      </div>

                      <div className='rounded-xl border border-border/60 bg-surface p-3.5'>
                        <dt className='text-xs font-medium text-muted-foreground'>{flow('termMonths')}</dt>
                        <dd className='mt-1 font-mono text-base font-semibold tabular-nums text-foreground'>
                          {requestTermLabel(request, flow, formatDate)}
                        </dd>
                      </div>

                      <div className='col-span-2 rounded-xl border border-border/60 bg-surface p-3.5 sm:col-span-1'>
                        <dt className='text-xs font-medium text-muted-foreground'>
                          {translate('redesign.peopleCount')}
                        </dt>
                        <dd className='mt-1 font-mono text-base font-semibold tabular-nums text-foreground'>
                          {formatNumber(request.lineCount)}
                        </dd>
                      </div>
                    </div>

                    {/* Personnel & Placement Details */}
                    <RequestPlanSwitch value={request.planSwitch} />
                    <dl className='grid gap-4 rounded-xl border border-border/60 bg-surface p-4 text-sm sm:grid-cols-2'>
                      <div className='border-b border-border/40 pb-3'>
                        <dt className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                          <UserRound strokeWidth={1.5} className='size-3.5' />
                          {translate('requester')}
                        </dt>
                        <dd className='mt-1 truncate font-medium text-foreground' title={request.requester.fullName}>
                          {request.requester.fullName}
                        </dd>
                        {request.requester.employeeCode && (
                          <dd className='font-mono text-xs text-muted-foreground'>{request.requester.employeeCode}</dd>
                        )}
                      </div>

                      <div className='border-b border-border/40 pb-3'>
                        <dt className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                          <Building2 strokeWidth={1.5} className='size-3.5' />
                          {translate('department')}
                        </dt>
                        <dd className='mt-1 truncate font-medium text-foreground' title={request.department.name}>
                          {request.department.name}
                        </dd>
                        {request.department.code && (
                          <dd className='font-mono text-xs text-muted-foreground'>{request.department.code}</dd>
                        )}
                      </div>

                      {request.beneficiary && (
                        <div className='border-b border-border/40 pb-3'>
                          <dt className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                            <UserCheck strokeWidth={1.5} className='size-3.5' />
                            {translate('beneficiary')}
                          </dt>
                          <dd
                            className='mt-1 truncate font-medium text-foreground'
                            title={request.beneficiary.fullName}
                          >
                            {request.beneficiary.fullName}
                          </dd>
                          {request.beneficiary.employeeCode && (
                            <dd className='font-mono text-xs text-muted-foreground'>
                              {request.beneficiary.employeeCode}
                            </dd>
                          )}
                        </div>
                      )}

                      <div className='border-b border-border/40 pb-3'>
                        <dt className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                          <Layers strokeWidth={1.5} className='size-3.5' />
                          {translate('plan')}
                        </dt>
                        <dd className='mt-1 truncate font-medium text-foreground'>
                          {request.plan?.planName ?? translate('noValue')}
                        </dd>
                      </div>

                      {request.routing.mode === ACCESS_REQUEST_ROUTING.VIA_HEAD && (
                        <div className='border-b border-border/40 pb-3 sm:border-b-0 sm:pb-0'>
                          <dt className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                            <Clock strokeWidth={1.5} className='size-3.5' />
                            {translate('currentAssignee')}
                          </dt>
                          <dd className='mt-1 truncate font-medium text-foreground'>
                            {request.needStep.assignee?.fullName ?? translate('awaitingAssignment')}
                          </dd>
                        </div>
                      )}

                      <div className='pb-1'>
                        <dt className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                          <Calendar strokeWidth={1.5} className='size-3.5' />
                          {translate('submittedAt')}
                        </dt>
                        <dd className='mt-1 font-mono text-xs tabular-nums text-foreground'>
                          {formatDateTime(request.submittedAt)}
                        </dd>
                      </div>
                    </dl>

                    {/* Business Reason Callout */}
                    <div className='space-y-1.5'>
                      <dt className='text-xs font-semibold uppercase tracking-wider text-muted-foreground'>
                        {translate('reason')}
                      </dt>
                      <dd className='rounded-xl border border-border/60 bg-surface-subtle/50 p-4 text-sm leading-relaxed text-foreground'>
                        <p className='whitespace-pre-wrap [overflow-wrap:anywhere]'>{request.businessReason}</p>
                      </dd>
                    </div>
                  </>
                )}

                {!embedded && <RequestHistoryDisclosure key={id} id={id} />}
                <EmployeeRequestSpend request={request} />
                {canRequest &&
                  request.state === ACCESS_REQUEST_STATE.AWAITING_REQUESTER_REVISION &&
                  request.requester.employeeId === employeeId && (
                    <RequestRevision
                      planSwitchRecovery
                      request={request}
                      departmentId={request.department.id}
                      id={id}
                      group={request.type === REQUEST_TYPE.GROUP_GRANT}
                      termMonths={request.termMonths}
                    />
                  )}
                {request.type === REQUEST_TYPE.GROUP_GRANT && (
                  <LiveRequestLines
                    revising={request.state === ACCESS_REQUEST_STATE.AWAITING_REQUESTER_REVISION}
                    id={id}
                    isRequester={
                      canRequest && request.requester.employeeId === employeeId && canRequesterWithdraw(request)
                    }
                  />
                )}

                {canRequest && request.requester.employeeId === employeeId && canRequesterWithdraw(request) && (
                  <div className='flex justify-end border-t border-border/60 pt-4'>
                    <EmployeeRequestWithdrawal id={id} />
                  </div>
                )}
              </div>
            )}
          </EmployeeSection>
        </div>
      </div>
    </div>
  )
}
