import { PolicyLibrary } from '~/entities/policy/components/policy-library'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { EmployeeLiveOverview } from './overview/views/employee-live-overview'
import { EmployeeLiveCreateView } from './software-request/views/employee-live-create-view'
import { EmployeeLiveRequestsView } from './my-requests/views/employee-live-requests-view'
import { EmployeeLiveRequestDetail } from './my-requests/views/employee-live-request-detail'
import { EmployeeLiveAccessView } from './my-software/views/employee-live-access-view'
import { EmployeeLiveReturnDetail } from './my-software/views/employee-live-return-detail'
import { EmployeeLiveProfile } from './profile-privacy/views/employee-live-profile'
import { EmployeeLivePrivacy } from './profile-privacy/views/employee-live-privacy'
import { PersonnelNotices } from '~/entities/personnel/components/personnel-notices'
import { EmployeeIssuesView } from './saas-issues/views/employee-issues-view'
import { EmployeeReportIssue } from './saas-issues/views/employee-report-issue'
import { EmployeeIssueDetail } from './saas-issues/views/employee-issue-detail'
import { EmployeeButton, EmployeeQueryState } from './shared/components/employee-api-ui'
import { isEmployeeResourceId } from './shared/employee-identifiers'
import type { EmployeeTabKey } from './enums'
import { canCreatePersonalRequest } from '~/entities/request/personal-request-permission'
import { getParentEmployeeMenuKey } from './employee-nav'

export function EmployeeScreen({
  tab,
  onSelectTab
}: {
  tab: EmployeeTabKey
  onSelectTab: (tab: EmployeeTabKey, params?: Record<string, string>) => void
}) {
  const { t: translate } = useTranslation('employee')
  const [searchParams] = useSearchParams()
  const me = useMeGet()
  const user = me.data?.data
  if (!user || me.isError) return <EmployeeQueryState query={me} empty={!user} />
  const id = searchParams.get('id') ?? ''
  const selfServiceOnly = false
  const canRequest = canCreatePersonalRequest(user)
  const ticketId = searchParams.get('ticketId')
  if (ticketId)
    return (
      <EmployeeLiveRequestDetail
        key={ticketId}
        id=''
        ticketId={ticketId}
        employeeId={user.employee.id}
        canRequest={canRequest}
        onBack={() => onSelectTab('my-requests')}
      />
    )
  const restricted = !canRequest && getParentEmployeeMenuKey(tab) === 'create-request'
  if (!restricted && ['request-detail', 'issue-detail', 'return-detail'].includes(tab) && !isEmployeeResourceId(id))
    return (
      <div className='space-y-4'>
        <h1 className='text-2xl font-semibold'>{translate('errors.missing')}</h1>
        <EmployeeButton
          onClick={() =>
            onSelectTab(tab === 'issue-detail' ? 'issues' : tab === 'return-detail' ? 'my-software' : 'my-requests')
          }
        >
          {translate('back')}
        </EmployeeButton>
      </div>
    )
  let content
  if (restricted) content = <p role='status'>{translate('requestUnavailable')}</p>
  else if (tab === 'overview')
    content = (
      <EmployeeLiveOverview
        name={user.employee.fullName}
        departmentName={user.employee.department?.name}
        jobTitle={user.employee.jobTitle}
        selfServiceOnly={selfServiceOnly}
        canRequest={canRequest}
        onSelectTab={onSelectTab}
      />
    )
  else if (tab === 'policies') content = <PolicyLibrary />
  else if (tab === 'profile') content = <EmployeeLiveProfile />
  else if (tab === 'privacy' || tab === 'data-export' || tab === 'data-usage') content = <EmployeeLivePrivacy />
  else if (tab === 'my-requests')
    content = <EmployeeLiveRequestsView canRequest={canRequest} onSelectTab={onSelectTab} />
  else if (tab === 'request-detail')
    content = (
      <EmployeeLiveRequestDetail
        key={id}
        id={id}
        employeeId={user.employee.id}
        canRequest={canRequest}
        onBack={() => onSelectTab('my-requests')}
      />
    )
  else if (tab === 'my-software' || tab === 'software-detail')
    content = <EmployeeLiveAccessView canRequest={canRequest} onSelectTab={onSelectTab} />
  else if (tab === 'return-detail')
    content = (
      <EmployeeLiveReturnDetail
        key={id}
        id={id}
        employeeId={user.employee.id}
        onBack={() => onSelectTab('my-software', { accessList: 'returns' })}
      />
    )
  else if (tab === 'issues') content = <EmployeeIssuesView onSelectTab={onSelectTab} />
  else if (tab === 'report-issue')
    content = (
      <EmployeeReportIssue
        onBack={() => onSelectTab('issues')}
        onCreated={(issueId) => onSelectTab('issue-detail', { id: issueId })}
      />
    )
  else if (tab === 'issue-detail')
    content = <EmployeeIssueDetail key={id} id={id} onBack={() => onSelectTab('issues')} />
  else content = <EmployeeLiveCreateView onSelectTab={onSelectTab} />
  return (
    <div className='space-y-6'>
      {selfServiceOnly && (
        <p role='status' className='rounded-md border border-warning/30 bg-warning/10 p-4 text-sm'>
          {translate('selfService')}
        </p>
      )}
      <PersonnelNotices
        onRequest={canRequest ? (planId) => onSelectTab('create-request', { mode: 'individual', planId }) : undefined}
      />
      {content}
    </div>
  )
}
