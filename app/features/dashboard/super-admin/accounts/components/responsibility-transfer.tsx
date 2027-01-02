import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { HandoverApplication } from './handover-application'
import { uuidPattern } from '../../shared/components/personnel-form'
import { useItAdminList } from '~/shared/api/generated/operations/it-admins/it-admin-list'
import { useApplicationResponsibilityTransfer } from '~/shared/api/generated/operations/applications/application-responsibility-transfer'
import { getApplicationListQueryKey } from '~/shared/api/generated/operations/applications/application-list'
import { getApplicationGetQueryKey } from '~/shared/api/generated/operations/applications/application-get'
import { getSuperAdminDashboardGetQueryKey } from '~/shared/api/generated/operations/dashboards/super-admin-dashboard-get'
import { getSubscriptionListQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-list'
import { getSubscriptionGetQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-get'
import { useSubscriptionResponsibleItAdminChange } from '~/shared/api/generated/operations/subscriptions/subscription-responsible-it-admin-change'
import { useWorkspaceList, getWorkspaceListQueryKey } from '~/shared/api/generated/operations/workspaces/workspace-list'
import { getWorkspaceGetQueryKey } from '~/shared/api/generated/operations/workspaces/workspace-get'
import { useWorkspaceResponsibleItAdminChange } from '~/shared/api/generated/operations/workspaces/workspace-responsible-it-admin-change'
import {
  useLicenseLotList,
  getLicenseLotListQueryKey
} from '~/shared/api/generated/operations/license-lots/license-lot-list'
import { getLicenseLotGetQueryKey } from '~/shared/api/generated/operations/license-lots/license-lot-get'
import { useLicenseLotResponsibleItAdminChange } from '~/shared/api/generated/operations/license-lots/license-lot-responsible-it-admin-change'
import { AdminField, AdminFormDialog, adminInputClass } from '../../shared/components/admin-form'
import { AdminSelect } from '../../shared/components/admin-select'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { useAdminMutationFeedback } from '../../shared/hooks/use-admin-mutation-feedback'

const subscriptionPattern = new RegExp(`^${uuidPattern}$`)
const RESOURCE_TABS = ['applications', 'subscriptions', 'workspaces', 'licenseLots'] as const
type ResourceTab = (typeof RESOURCE_TABS)[number]

export function ResponsibilityTransfer({
  onClose,
  initialWorkspace
}: {
  onClose: () => void
  initialWorkspace?: { id: string; name: string }
}) {
  const { t: translate } = useTranslation('adminAccounts')
  const [resourceTab, setResourceTab] = useState<ResourceTab>('workspaces')

  const [adminPage, setAdminPage] = useState(1)
  const [application, setApplication] = useState<{ id: string; name: string } | null>(null)
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null)
  const [subscriptionId, setSubscriptionId] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const validSubscription = subscriptionPattern.test(subscriptionId)
  const [workspacePage, setWorkspacePage] = useState(1)
  const [workspace, setWorkspace] = useState<{ id: string; name: string } | null>(initialWorkspace ?? null)
  const [licenseLotPage, setLicenseLotPage] = useState(1)
  const [licenseLot, setLicenseLot] = useState<{ id: string; name: string } | null>(null)
  const [reason, setReason] = useState('')

  const workspaces = useWorkspaceList(
    { page: workspacePage, pageSize: 20 },
    { query: { enabled: resourceTab === 'workspaces' } }
  )
  const licenseLots = useLicenseLotList(
    { page: licenseLotPage, pageSize: 20 },
    { query: { enabled: resourceTab === 'licenseLots' } }
  )
  const admins = useItAdminList({ page: adminPage, pageSize: 20 })

  const appFeedback = useAdminMutationFeedback(
    [
      getSuperAdminDashboardGetQueryKey(),
      getApplicationListQueryKey(),
      ...(application ? [getApplicationGetQueryKey(application.id)] : [])
    ],
    onClose
  )
  const subFeedback = useAdminMutationFeedback(
    [
      getSuperAdminDashboardGetQueryKey(),
      getSubscriptionListQueryKey(),
      ...(validSubscription ? [getSubscriptionGetQueryKey(subscriptionId)] : [])
    ],
    onClose
  )
  const wsFeedback = useAdminMutationFeedback(
    [
      getSuperAdminDashboardGetQueryKey(),
      getWorkspaceListQueryKey(),
      ...(workspace ? [getWorkspaceGetQueryKey(workspace.id)] : [])
    ],
    onClose
  )
  const lotFeedback = useAdminMutationFeedback(
    [
      getSuperAdminDashboardGetQueryKey(),
      getLicenseLotListQueryKey(),
      ...(licenseLot ? [getLicenseLotGetQueryKey(licenseLot.id)] : [])
    ],
    onClose
  )

  function unchanged() {
    toast.info(translate('applicationHandover.unchanged'), { id: 'admin-write' })
    onClose()
  }
  const appMutation = useApplicationResponsibilityTransfer({
    mutation: {
      ...appFeedback,
      retry: false,
      onSuccess: (result) => (result.data?.changed === false ? unchanged() : appFeedback.onSuccess(result))
    }
  })
  const subMutation = useSubscriptionResponsibleItAdminChange({
    mutation: {
      ...subFeedback,
      retry: false,
      onSuccess: (result) => (result.data?.changed === false ? unchanged() : subFeedback.onSuccess(result))
    }
  })
  const wsMutation = useWorkspaceResponsibleItAdminChange({ mutation: { ...wsFeedback, retry: false } })
  const lotMutation = useLicenseLotResponsibleItAdminChange({ mutation: { ...lotFeedback, retry: false } })

  const trimmedReason = reason.trim()
  const pending = appMutation.isPending || subMutation.isPending || wsMutation.isPending || lotMutation.isPending

  const submitDisabled =
    !target ||
    admins.isFetching ||
    admins.isError ||
    (resourceTab === 'applications' && (!application || !confirmed)) ||
    (resourceTab === 'subscriptions' && (!validSubscription || !trimmedReason || !confirmed)) ||
    (resourceTab === 'workspaces' && (!workspace || !trimmedReason || workspaces.isFetching || workspaces.isError)) ||
    (resourceTab === 'licenseLots' && (!licenseLot || !trimmedReason || licenseLots.isFetching || licenseLots.isError))

  return (
    <AdminFormDialog
      page
      title={translate('applicationHandover.title')}
      pending={pending}
      onClose={onClose}
      submitLabel={translate(
        resourceTab === 'applications' || resourceTab === 'subscriptions'
          ? 'applicationHandover.confirm'
          : 'applicationHandover.submit'
      )}
      submitDisabled={submitDisabled}
      onSubmit={(event) => {
        event.preventDefault()
        if (submitDisabled || pending || !target) return
        if (resourceTab === 'applications' && application) {
          appMutation.mutate({ id: application.id, data: { toItAdminEmployeeId: target.id } })
        } else if (resourceTab === 'subscriptions' && validSubscription) {
          subMutation.mutate({ id: subscriptionId, data: { employeeId: target.id, reason: trimmedReason } })
        } else if (resourceTab === 'workspaces' && workspace) {
          wsMutation.mutate({ id: workspace.id, data: { employeeId: target.id, reason: trimmedReason } })
        } else if (resourceTab === 'licenseLots' && licenseLot) {
          lotMutation.mutate({ id: licenseLot.id, data: { employeeId: target.id, reason: trimmedReason } })
        }
      }}
    >
      <div
        role='tablist'
        aria-label={translate('applicationHandover.resourceTabsLabel')}
        className='flex w-full gap-1 overflow-x-auto rounded-lg border border-border/70 bg-surface-subtle/60 p-1'
      >
        {RESOURCE_TABS.map((tab) => (
          <button
            key={tab}
            type='button'
            role='tab'
            aria-selected={resourceTab === tab}
            disabled={pending}
            className='min-h-11 shrink-0 rounded-md px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-surface hover:text-foreground aria-selected:bg-primary-soft aria-selected:text-primary-ink'
            onClick={() => {
              if (tab === resourceTab) return
              setResourceTab(tab)
              setConfirmed(false)
              setApplication(null)
              setSubscriptionId('')
              setReason('')
              setTarget(null)
            }}
          >
            {translate(`applicationHandover.tabs.${tab}`)}
          </button>
        ))}
      </div>

      {resourceTab === 'applications' && (
        <HandoverApplication
          application={application}
          onSelect={(next) => {
            setApplication(next)
            setConfirmed(false)
          }}
        />
      )}
      {resourceTab === 'subscriptions' && (
        <AdminField
          label={translate('applicationHandover.subscriptionLabel')}
          required
          description={translate('applicationHandover.subscriptionHelp')}
        >
          <input
            required
            className={adminInputClass}
            autoComplete='off'
            spellCheck={false}
            value={subscriptionId}
            pattern={uuidPattern}
            placeholder={translate('applicationHandover.subscriptionPlaceholder')}
            aria-invalid={!!subscriptionId && !validSubscription}
            aria-describedby={subscriptionId && !validSubscription ? 'subscription-id-error' : undefined}
            onChange={(event) => {
              setConfirmed(false)
              setSubscriptionId(event.target.value.trim())
            }}
          />
        </AdminField>
      )}
      {resourceTab === 'subscriptions' && subscriptionId && !validSubscription && (
        <p id='subscription-id-error' className='text-sm text-danger'>
          {translate('applicationHandover.invalidId')}
        </p>
      )}

      {resourceTab === 'workspaces' && (
        <AdminQueryState query={workspaces}>
          <AdminField
            label={translate('applicationHandover.workspaceLabel')}
            required
            description={translate('applicationHandover.workspaceHelp')}
          >
            <AdminSelect
              required
              value={workspace?.id ?? ''}
              onChange={(_, option) => setWorkspace(option ? { id: option.value, name: option.label } : null)}
              selectedLabel={workspace?.name}
              loading={workspaces.isFetching}
              options={(workspaces.data?.data?.items ?? []).map((item) => ({
                value: item.id,
                label: item.name,
                description: item.responsibleItAdmin?.name
              }))}
              placeholder={translate('applicationHandover.workspacePlaceholder')}
              emptyText={translate('applicationHandover.noWorkspaces')}
            />
          </AdminField>
          <AdminPagination
            pagination={workspaces.data?.data?.pagination}
            onPageChange={setWorkspacePage}
            disabled={workspaces.isFetching}
          />
        </AdminQueryState>
      )}

      {resourceTab === 'licenseLots' && (
        <AdminQueryState query={licenseLots}>
          <AdminField
            label={translate('applicationHandover.licenseLotLabel')}
            required
            description={translate('applicationHandover.licenseLotHelp')}
          >
            <AdminSelect
              required
              value={licenseLot?.id ?? ''}
              onChange={(_, option) => setLicenseLot(option ? { id: option.value, name: option.label } : null)}
              selectedLabel={licenseLot?.name}
              loading={licenseLots.isFetching}
              options={(licenseLots.data?.data?.items ?? []).map((item) => ({
                value: item.id,
                label: `${item.plan.name} (${item.purchasedOn})`
              }))}
              placeholder={translate('applicationHandover.licenseLotPlaceholder')}
              emptyText={translate('applicationHandover.noLicenseLots')}
            />
          </AdminField>
          <AdminPagination
            pagination={licenseLots.data?.data?.pagination}
            onPageChange={setLicenseLotPage}
            disabled={licenseLots.isFetching}
          />
        </AdminQueryState>
      )}

      <AdminQueryState query={admins}>
        <AdminField
          label={translate('applicationHandover.target')}
          required
          description={translate('applicationHandover.targetHelp')}
        >
          <AdminSelect
            required
            value={target?.id ?? ''}
            onChange={(_, option) => {
              setConfirmed(false)
              setTarget(option ? { id: option.value, name: option.label } : null)
            }}
            selectedLabel={target?.name}
            loading={admins.isFetching}
            options={(admins.data?.data?.items ?? []).map((item) => ({
              value: item.employeeId,
              label: item.fullName,
              description: item.employeeCode
            }))}
            placeholder={translate('ui.pickItAdmin')}
          />
        </AdminField>
        <AdminPagination
          pagination={(admins.data?.data?.pagination.totalPages ?? 0) > 1 ? admins.data?.data?.pagination : undefined}
          onPageChange={setAdminPage}
          disabled={admins.isFetching}
        />
      </AdminQueryState>

      {resourceTab !== 'applications' && (
        <AdminField
          label={translate('applicationHandover.reasonLabel')}
          required
          description={translate('applicationHandover.reasonHelp')}
        >
          <textarea
            required
            minLength={1}
            maxLength={500}
            className={adminInputClass}
            placeholder={translate('applicationHandover.reasonPlaceholder')}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </AdminField>
      )}
      {target &&
        ((resourceTab === 'applications' && application) || (resourceTab === 'subscriptions' && validSubscription)) && (
          <label className='flex min-h-11 items-start gap-3 rounded-md bg-surface-subtle p-3 text-sm'>
            <input
              type='checkbox'
              required
              className='mt-1'
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            <span className='min-w-0 break-words'>
              {translate(
                resourceTab === 'applications'
                  ? 'applicationHandover.checkApplication'
                  : 'applicationHandover.checkSubscription',
                { resource: resourceTab === 'applications' ? application?.name : subscriptionId, person: target.name }
              )}
            </span>
          </label>
        )}
    </AdminFormDialog>
  )
}
