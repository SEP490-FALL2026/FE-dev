import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDepartmentList } from '~/shared/api/generated/operations/departments/department-list'
import {
  useDepartmentSoftwareList,
  getDepartmentSoftwareListQueryKey
} from '~/shared/api/generated/operations/department-software-list/department-software-list'
import { useItAdminList } from '~/shared/api/generated/operations/it-admins/it-admin-list'
import { useApplicationResponsibilityTransfer } from '~/shared/api/generated/operations/applications/application-responsibility-transfer'
import { getApplicationListQueryKey } from '~/shared/api/generated/operations/applications/application-list'
import { getApplicationGetQueryKey } from '~/shared/api/generated/operations/applications/application-get'
import { getSuperAdminDashboardGetQueryKey } from '~/shared/api/generated/operations/dashboards/super-admin-dashboard-get'
import {
  useSubscriptionList,
  getSubscriptionListQueryKey
} from '~/shared/api/generated/operations/subscriptions/subscription-list'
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
import { useDebouncedValue } from '~/shared/lib/use-debounced-value'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { useAdminMutationFeedback } from '../../shared/hooks/use-admin-mutation-feedback'

const RESOURCE_TABS = ['applications', 'subscriptions', 'workspaces', 'licenseLots'] as const
type ResourceTab = (typeof RESOURCE_TABS)[number]

export function ResponsibilityTransfer({ onClose }: { onClose: () => void }) {
  const { t: translate } = useTranslation('adminAccounts')
  const [resourceTab, setResourceTab] = useState<ResourceTab>('applications')

  const [departmentId, setDepartmentId] = useState('')
  const [departmentPage, setDepartmentPage] = useState(1)
  const [softwarePage, setSoftwarePage] = useState(1)
  const [adminPage, setAdminPage] = useState(1)
  const [application, setApplication] = useState<{ id: string; name: string } | null>(null)
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null)
  const [departmentSearch, setDepartmentSearch] = useState('')
  const [departmentLabel, setDepartmentLabel] = useState('')
  const debouncedDepartmentSearch = useDebouncedValue(departmentSearch, 300)

  const [subscriptionPage, setSubscriptionPage] = useState(1)
  const [subscription, setSubscription] = useState<{ id: string; name: string } | null>(null)
  const [workspacePage, setWorkspacePage] = useState(1)
  const [workspace, setWorkspace] = useState<{ id: string; name: string } | null>(null)
  const [licenseLotPage, setLicenseLotPage] = useState(1)
  const [licenseLot, setLicenseLot] = useState<{ id: string; name: string } | null>(null)
  const [reason, setReason] = useState('')

  const departments = useDepartmentList(
    {
      page: departmentPage,
      pageSize: 20,
      ...(debouncedDepartmentSearch ? { search: debouncedDepartmentSearch } : {})
    },
    { query: { enabled: resourceTab === 'applications' } }
  )
  const software = useDepartmentSoftwareList(
    departmentId,
    { page: softwarePage, pageSize: 20 },
    { query: { enabled: resourceTab === 'applications' && Boolean(departmentId) } }
  )
  const subscriptions = useSubscriptionList(
    { page: subscriptionPage, pageSize: 20 },
    { query: { enabled: resourceTab === 'subscriptions' } }
  )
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
      getDepartmentSoftwareListQueryKey(departmentId),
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
      ...(subscription ? [getSubscriptionGetQueryKey(subscription.id)] : [])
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

  const appMutation = useApplicationResponsibilityTransfer({ mutation: { ...appFeedback, retry: false } })
  const subMutation = useSubscriptionResponsibleItAdminChange({ mutation: { ...subFeedback, retry: false } })
  const wsMutation = useWorkspaceResponsibleItAdminChange({ mutation: { ...wsFeedback, retry: false } })
  const lotMutation = useLicenseLotResponsibleItAdminChange({ mutation: { ...lotFeedback, retry: false } })

  const apps = Array.from(
    new Map(
      (software.data?.data?.items ?? []).map((item) => [
        item.applicationId,
        { id: item.applicationId, name: item.applicationName }
      ])
    ).values()
  )

  const trimmedReason = reason.trim()
  const pending = appMutation.isPending || subMutation.isPending || wsMutation.isPending || lotMutation.isPending

  const submitDisabled =
    !target ||
    admins.isFetching ||
    admins.isError ||
    (resourceTab === 'applications' && (!application || software.isFetching || software.isError)) ||
    (resourceTab === 'subscriptions' &&
      (!subscription || !trimmedReason || subscriptions.isFetching || subscriptions.isError)) ||
    (resourceTab === 'workspaces' && (!workspace || !trimmedReason || workspaces.isFetching || workspaces.isError)) ||
    (resourceTab === 'licenseLots' &&
      (!licenseLot || !trimmedReason || licenseLots.isFetching || licenseLots.isError))

  return (
    <AdminFormDialog
      page
      title={translate('applicationHandover.title')}
      pending={pending}
      onClose={onClose}
      submitLabel={translate('applicationHandover.submit')}
      submitDisabled={submitDisabled}
      onSubmit={(event) => {
        event.preventDefault()
        if (submitDisabled || pending || !target) return
        if (resourceTab === 'applications' && application) {
          appMutation.mutate({ id: application.id, data: { toItAdminEmployeeId: target.id } })
        } else if (resourceTab === 'subscriptions' && subscription) {
          subMutation.mutate({ id: subscription.id, data: { employeeId: target.id, reason: trimmedReason } })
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
            className='min-h-9 shrink-0 rounded-md px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-surface hover:text-foreground aria-selected:bg-primary-soft aria-selected:text-primary-ink'
            onClick={() => setResourceTab(tab)}
          >
            {translate(`applicationHandover.tabs.${tab}`)}
          </button>
        ))}
      </div>

      <p className='text-sm text-muted-foreground'>
        {translate(resourceTab === 'applications' ? 'applicationHandover.help' : 'applicationHandover.resourceHelp')}
      </p>

      {resourceTab === 'applications' && (
        <>
          <AdminQueryState query={departments}>
            <AdminField
              label={translate('applicationHandover.department')}
              required
              description={translate('applicationHandover.departmentHelp')}
            >
              <AdminSelect
                required
                value={departmentId}
                onChange={(next, option) => {
                  setDepartmentId(next)
                  setDepartmentLabel(option?.label ?? '')
                  setApplication(null)
                  setSoftwarePage(1)
                }}
                onSearchChange={(text) => {
                  setDepartmentSearch(text)
                  setDepartmentPage(1)
                }}
                selectedLabel={departmentLabel}
                loading={departments.isFetching}
                options={(departments.data?.data?.items ?? []).map((item) => ({
                  value: item.id,
                  label: item.name,
                  description: item.code
                }))}
                placeholder={translate('ui.pickDepartment')}
              />
            </AdminField>
            <AdminPagination
              pagination={departments.data?.data?.pagination}
              onPageChange={(page) => {
                setDepartmentPage(page)
                setDepartmentId('')
                setApplication(null)
              }}
              disabled={departments.isFetching}
            />
          </AdminQueryState>
          {departmentId && (
            <AdminQueryState query={software}>
              <AdminField
                label={translate('applicationHandover.application')}
                required
                description={translate('applicationHandover.applicationHelp')}
              >
                <AdminSelect
                  required
                  value={application?.id ?? ''}
                  onChange={(_, option) => setApplication(option ? { id: option.value, name: option.label } : null)}
                  selectedLabel={application?.name}
                  loading={software.isFetching}
                  options={apps.map((item) => ({ value: item.id, label: item.name }))}
                  placeholder={translate('ui.pickApplication')}
                  emptyText={translate('ui.noApplications')}
                />
              </AdminField>
              <AdminPagination
                pagination={software.data?.data?.pagination}
                onPageChange={setSoftwarePage}
                disabled={software.isFetching}
              />
            </AdminQueryState>
          )}
        </>
      )}

      {resourceTab === 'subscriptions' && (
        <AdminQueryState query={subscriptions}>
          <AdminField
            label={translate('applicationHandover.subscriptionLabel')}
            required
            description={translate('applicationHandover.subscriptionHelp')}
          >
            <AdminSelect
              required
              value={subscription?.id ?? ''}
              onChange={(_, option) => setSubscription(option ? { id: option.value, name: option.label } : null)}
              selectedLabel={subscription?.name}
              loading={subscriptions.isFetching}
              options={(subscriptions.data?.data?.items ?? []).map((item) => ({
                value: item.id,
                label: `${item.applicationName} — ${item.planName}`,
                description: item.responsibleItAdmin?.fullName
              }))}
              placeholder={translate('applicationHandover.subscriptionPlaceholder')}
              emptyText={translate('applicationHandover.noSubscriptions')}
            />
          </AdminField>
          <AdminPagination
            pagination={subscriptions.data?.data?.pagination}
            onPageChange={setSubscriptionPage}
            disabled={subscriptions.isFetching}
          />
        </AdminQueryState>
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
                description: item.responsibleItAdmin?.fullName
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
            onChange={(_, option) => setTarget(option ? { id: option.value, name: option.label } : null)}
            selectedLabel={target?.name}
            loading={admins.isFetching}
            options={(admins.data?.data?.items ?? []).map((item) => ({ value: item.employeeId, label: item.fullName }))}
            placeholder={translate('ui.pickItAdmin')}
          />
        </AdminField>
        <AdminPagination
          pagination={admins.data?.data?.pagination}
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
    </AdminFormDialog>
  )
}
