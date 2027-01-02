import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useStepCongestionList } from '~/shared/api/generated/operations/step-congestion/step-congestion-list'
import { getStepCongestionIncidentListQueryKey } from '~/shared/api/generated/operations/step-congestion/step-congestion-incident-list'
import { useStepCongestionIncidentRecord } from '~/shared/api/generated/operations/step-congestion/step-congestion-incident-record'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminPageHeader } from '../../shared/components/admin-page-header'
import { WorkspaceEmptyState } from '~/shared/ui/workspace-empty-state'
import { ChevronDown, CircleCheck } from 'lucide-react'
import { WorkspaceDataTable } from '~/shared/ui/workspace-data-table'
import { MonitoringPanel } from '../components/monitoring-presentation'
import { MonitoringPicker } from '../components/monitoring-picker'
import { isMonitoringView, type MonitoringView } from '../monitoring-views'
import { AdminField, AdminFormDialog, adminButtonClass, adminInputClass } from '../../shared/components/admin-form'
import { useAdminMutationFeedback } from '../../shared/hooks/use-admin-mutation-feedback'
import { useDashboardFormat } from '../../../dashboard-ui'
import { CongestionDetails } from '../components/congestion-details'
import { MonitoringNoticePanel } from '../components/monitoring-notice-panel'
import { RoleRightsPanel } from '../components/role-rights-panel'
import { OperationsReports } from '../components/operations-reports'
import { AuditTrailPanel } from '../components/audit-trail-panel'
import { RequestTimingReport } from '../components/request-timing-report'
import { GhostSeatAdminPanel } from '../components/ghost-seat-admin-panel'
import { UnplacedWorkDesignationsPanel } from '../components/unplaced-work-designations-panel'
import { ControlledWaitsPanel } from '../components/controlled-waits-panel'
import {
  DeviceReturnsMonitoringPanel,
  LicenseLotsMonitoringPanel,
  WorkspacesMonitoringPanel
} from '../components/read-only-monitoring-panels'

export function SuperAdminOperationsView() {
  const { t: translate } = useTranslation('admin')
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedView = searchParams.get('view')
  const report: MonitoringView = isMonitoringView(requestedView) ? requestedView : 'workflow'
  const setReport = (next: MonitoringView) =>
    setSearchParams(next === 'workflow' ? { tab: 'operations' } : { tab: 'operations', view: next }, { replace: true })
  return (
    <div className='min-w-0 space-y-5'>
      <AdminPageHeader
        title={translate('operations.title')}
        subtitle={translate(`ui.operationsHint.${report}`)}
        actions={<MonitoringPicker value={report} onChange={setReport} />}
      />
      <section aria-label={translate(`oversight.${report}`)} className='min-w-0'>
        {report === 'workflow' ? (
          <WorkflowMonitoring />
        ) : report === 'unplacedWork' ? (
          <UnplacedWorkDesignationsPanel />
        ) : report === 'workspaces' ? (
          <WorkspacesMonitoringPanel />
        ) : report === 'licenseLots' ? (
          <LicenseLotsMonitoringPanel />
        ) : report === 'deviceReturns' ? (
          <DeviceReturnsMonitoringPanel />
        ) : report === 'monitoringNotice' ? (
          <MonitoringNoticePanel />
        ) : report === 'roleRights' ? (
          <RoleRightsPanel />
        ) : report === 'auditTrail' ? (
          <AuditTrailPanel />
        ) : report === 'requestTiming' ? (
          <RequestTimingReport />
        ) : report === 'ghostSeats' ? (
          <GhostSeatAdminPanel />
        ) : (
          <OperationsReports key={report} report={report} />
        )}
      </section>
    </div>
  )
}

function WorkflowMonitoring() {
  const { t: translate } = useTranslation('admin')
  const { formatNumber } = useDashboardFormat()
  const [congestionPage, setCongestionPage] = useState(1)
  const congestion = useStepCongestionList({ page: congestionPage, pageSize: 20 })
  const [incident, setIncident] = useState<{ holderEmployeeId: string | null; description: string } | null>(null)
  const [selectedHolder, setSelectedHolder] = useState<string | null | undefined>(undefined)
  const feedback = useAdminMutationFeedback([getStepCongestionIncidentListQueryKey()], () => setIncident(null))
  const mutation = useStepCongestionIncidentRecord({ mutation: feedback })
  if (selectedHolder !== undefined)
    return <CongestionDetails holderEmployeeId={selectedHolder} onClose={() => setSelectedHolder(undefined)} />
  return (
    <div className='space-y-5'>
      <ControlledWaitsPanel />
      <MonitoringPanel
        title={translate('operations.congestion')}
        pagination={congestion.data?.data?.pagination}
        onPageChange={setCongestionPage}
        disabled={congestion.isFetching}
      >
        <AdminQueryState query={congestion}>
          <WorkspaceDataTable
            items={congestion.data?.data?.items ?? []}
            rowKey={(item) => item.holder?.employeeId ?? 'unassigned'}
            label={translate('operations.congestion')}
            emptyState={
              <WorkspaceEmptyState
                icon={CircleCheck}
                title={translate('ui.noCongestionTitle')}
                description={translate('ui.noCongestionHint')}
              />
            }
            columns={[
              {
                key: 'holder',
                label: translate('operations.holder'),
                render: (item) => (
                  <p className='line-clamp-2 font-semibold' title={item.holder?.fullName}>
                    {item.holder?.fullName ?? translate('none')}
                  </p>
                )
              },
              {
                key: 'steps',
                label: translate('operations.waitingSteps'),
                align: 'right',
                render: (item) => formatNumber(item.openSteps)
              },
              {
                key: 'reminders',
                label: translate('operations.reminders'),
                align: 'right',
                render: (item) => formatNumber(item.totalReminders)
              }
            ]}
            actionLabel={translate('actions')}
            actionHeader={translate('actions')}
            renderAction={(item) => (
              <details className='relative inline-block text-left'>
                <summary className={`${adminButtonClass} cursor-pointer list-none`}>
                  {translate('actions')}
                  <ChevronDown aria-hidden strokeWidth={1.5} className='size-4' />
                </summary>
                <div className='absolute right-0 z-10 mt-1 grid min-w-44 gap-1 rounded-md border border-border bg-surface p-2 shadow-lg'>
                  <button
                    type='button'
                    className={adminButtonClass}
                    onClick={() => setSelectedHolder(item.holder?.employeeId ?? null)}
                  >
                    {translate('details')}
                  </button>
                  <button
                    type='button'
                    className={adminButtonClass}
                    onClick={() => setIncident({ holderEmployeeId: item.holder?.employeeId ?? null, description: '' })}
                  >
                    {translate('operations.incident')}
                  </button>
                </div>
              </details>
            )}
          />
        </AdminQueryState>
      </MonitoringPanel>
      {incident && (
        <AdminFormDialog
          title={translate('operations.incident')}
          pending={mutation.isPending}
          onClose={() => setIncident(null)}
          onSubmit={(event) => {
            event.preventDefault()
            mutation.mutate({
              data: { holderEmployeeId: incident.holderEmployeeId, description: incident.description.trim() }
            })
          }}
        >
          <AdminField label={translate('operations.description')}>
            <textarea
              required
              minLength={1}
              maxLength={1000}
              placeholder={translate('operations.descriptionPlaceholder')}
              className={adminInputClass}
              value={incident.description}
              onChange={(event) => setIncident({ ...incident, description: event.target.value })}
            />
          </AdminField>
        </AdminFormDialog>
      )}
    </div>
  )
}
