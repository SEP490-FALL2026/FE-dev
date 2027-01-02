import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useSearchParams } from 'react-router'
import { useAppUserGet } from '~/shared/api/generated/operations/app-users/app-user-get'
import { useWorkspaceGet } from '~/shared/api/generated/operations/workspaces/workspace-get'
import { personnelHandoverParams, type SuperAdminSelectTab, type SuperAdminTabKey } from './super-admin-nav'
import { AdminEmpty, AdminQueryState } from './shared/components/admin-query-state'
import { adminButtonClass } from './shared/components/admin-form'
import { SuperAdminOverviewView } from './overview/views/super-admin-overview-view'
import { ResponsibilityTransfer } from './accounts/components/responsibility-transfer'
import { AccountInviteDialog } from './accounts/components/account-invite-dialog'
import { AccountDetailModal } from './accounts/components/account-detail-modal'
import { SuperAdminDepartmentsView } from './departments/views/super-admin-departments-view'
import { SuperAdminPersonnelView } from './personnel/views/super-admin-personnel-view'
import { SuperAdminRemindersView } from './reminders/views/super-admin-reminders-view'
import { SuperAdminOperationsView } from './operations/views/super-admin-operations-view'
import { SuperAdminPoliciesView } from './policies'
import { resolveSuperAdminRoute } from './super-admin-route'
import type { PersonnelFormRoute } from './personnel/personnel-navigation'
import './super-admin.css'

export function SuperAdminScreen({ tab, onSelectTab }: { tab: SuperAdminTabKey; onSelectTab: SuperAdminSelectTab }) {
  return (
    <div className='admin-workspace mx-auto w-full max-w-[1600px]'>
      <SuperAdminContent tab={tab} onSelectTab={onSelectTab} />
    </div>
  )
}

function SuperAdminContent({ tab, onSelectTab }: { tab: SuperAdminTabKey; onSelectTab: SuperAdminSelectTab }) {
  const [searchParams] = useSearchParams()
  const { pathname } = useLocation()
  const route = resolveSuperAdminRoute(pathname, searchParams)
  if ('redirect' in route) return <Navigate replace to={route.redirect} />
  if (searchParams.get('tab') === 'accounts') return <AccountBookmarkRedirect params={searchParams} />

  switch (tab) {
    case 'departments':
      return <SuperAdminDepartmentsView />
    case 'personnel':
      return <PersonnelContent form={route.form} />
    case 'reminders':
      return <SuperAdminRemindersView />
    case 'operations':
      return <SuperAdminOperationsView />
    case 'policies':
      return <SuperAdminPoliciesView />
    default:
      return <SuperAdminOverviewView onSelectTab={onSelectTab} />
  }
}

function PersonnelContent({ form }: { form?: PersonnelFormRoute }) {
  const [params, setParams] = useSearchParams()
  const action = params.get('action')
  const closeAction = () => {
    const next = new URLSearchParams(params)
    next.delete('action')
    next.delete('workspaceId')
    setParams(next, { replace: true })
  }
  const workspaceId = params.get('workspaceId')

  return (
    <>
      <SuperAdminPersonnelView
        form={form}
        handover={
          action === 'handover' && (
            <PersonnelHandover key={workspaceId} workspaceId={workspaceId} onClose={closeAction} />
          )
        }
        onInviteAccount={() => {
          const next = new URLSearchParams(params)
          next.set('action', 'invite')
          setParams(next)
        }}
        renderAccountDetail={(id, onClose) => <AccountDetailModal page id={id} onClose={onClose} />}
      />
      {action === 'invite' && <AccountInviteDialog onClose={closeAction} />}
    </>
  )
}

function PersonnelHandover({ workspaceId, onClose }: { workspaceId: string | null; onClose: () => void }) {
  const { t: translate } = useTranslation('adminPersonnel')
  const query = useWorkspaceGet(workspaceId ?? '', { query: { enabled: !!workspaceId, retry: false } })
  const workspace = query.data?.data
  if (!workspaceId || (query.isSuccess && workspace?.id === workspaceId)) {
    return (
      <ResponsibilityTransfer
        initialWorkspace={workspaceId && workspace ? { id: workspace.id, name: workspace.name } : undefined}
        onClose={onClose}
      />
    )
  }

  return (
    <div className='space-y-4'>
      <button type='button' className={adminButtonClass} onClick={onClose}>
        {translate('backToEmployees')}
      </button>
      <AdminQueryState query={query}>
        <AdminEmpty />
      </AdminQueryState>
    </div>
  )
}

function AccountBookmarkRedirect({ params }: { params: URLSearchParams }) {
  const accountId = params.get('id')
  const workspaceId = params.get('workspaceId')
  const account = useAppUserGet(accountId ?? '', { query: { enabled: !!accountId && !workspaceId, retry: false } })
  if (workspaceId) return <Navigate replace to={{ search: personnelHandoverParams(workspaceId).toString() }} />
  if (accountId && account.isPending) return <AdminQueryState query={account}>{null}</AdminQueryState>

  const next = new URLSearchParams({ tab: 'personnel' })
  const employeeId = account.data?.data?.employee?.id
  if (employeeId) next.set('employeeId', employeeId)
  else if (params.get('action') === 'invite') next.set('action', 'invite')
  else if (params.get('section') === 'responsibilities') next.set('role', 'SPENDING_APPROVER')
  return <Navigate replace to={{ search: next.toString() }} />
}
