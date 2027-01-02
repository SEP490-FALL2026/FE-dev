import { RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useDashboardFormat } from '../../../dashboard-ui'
import { useOnboardingChecklistGet } from '~/shared/api/generated/operations/onboarding/onboarding-checklist-get'
import { useSuperAdminWatchGet } from '~/shared/api/generated/operations/super-admin-watch/super-admin-watch-get'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { adminButtonClass } from '../../shared/components/admin-form'
import type { SuperAdminSelectTab } from '../../super-admin-nav'
import { useSuperAdminDashboardGet } from '~/shared/api/generated/operations/dashboards/super-admin-dashboard-get'
import { DashboardMetrics } from '../components/dashboard-metrics'
import { SetupSummary } from '../components/setup-summary'
import { AdminHealthCard } from '../components/admin-health-card'
import { DepartmentAttention } from '../components/department-attention'
import { organizationFacts } from '../overview-model'
import { SetupChecklist } from '../components/setup-checklist'
import '../overview.css'

export function SuperAdminOverviewView({ onSelectTab }: { onSelectTab: SuperAdminSelectTab }) {
  const { t: translate } = useTranslation('admin')
  const { formatDate } = useDashboardFormat()
  const dashboard = useSuperAdminDashboardGet()
  const checklist = useOnboardingChecklistGet()
  const watch = useSuperAdminWatchGet()
  const steps = checklist.data?.data?.steps ?? []
  const facts = organizationFacts(steps)
  const refreshing = checklist.isFetching || watch.isFetching || dashboard.isFetching
  return (
    <div className='@container space-y-5 pb-5'>
      <header className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
        <div className='min-w-0 flex-1'>
          <h1 className='text-xl font-semibold leading-tight sm:text-2xl'>{translate('overview.metrics.title')}</h1>
          <div className='mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm tabular-nums text-muted-foreground'>
            {facts && (
              <>
                <span title={translate('overview.facts.activeEmployees')}>
                  {translate('overview.redesign.activePeople', { count: facts.activeEmployees })}
                </span>
                <span aria-hidden>·</span>
                <span title={translate('overview.facts.activeDepartments')}>
                  {translate('overview.redesign.activeUnits', { count: facts.activeDepartments })}
                </span>
              </>
            )}
            {dashboard.data?.data && (
              <span className='basis-full @xl:hidden'>
                {translate('overview.metrics.asOf', { date: formatDate(dashboard.data.data.asOf) })}
              </span>
            )}
          </div>
        </div>
        {dashboard.data?.data && (
          <span className='hidden text-sm text-muted-foreground @xl:inline'>
            {translate('overview.metrics.asOf', { date: formatDate(dashboard.data.data.asOf) })}
          </span>
        )}
        <button
          type='button'
          className={`${adminButtonClass} shrink-0 self-start @xl:self-center`}
          disabled={refreshing}
          aria-busy={refreshing}
          onClick={() => {
            void Promise.all([checklist.refetch(), watch.refetch(), dashboard.refetch()])
          }}
        >
          <RefreshCw
            aria-hidden
            strokeWidth={1.5}
            className={`size-4 ${refreshing ? 'motion-safe:animate-spin' : ''}`}
          />
          <span className='sr-only @xl:not-sr-only'>{translate('overview.redesign.refresh')}</span>
        </button>
      </header>
      <div className='grid items-start gap-5 @min-[54rem]:grid-cols-[minmax(0,1.7fr)_minmax(21rem,1fr)]'>
        <div className='min-w-0 space-y-5'>
          <AdminQueryState query={dashboard}>
            {dashboard.data?.data ? (
              <DashboardMetrics {...dashboard.data.data} onSelectTab={onSelectTab} />
            ) : (
              <p role='status'>{translate('overview.metrics.missing')}</p>
            )}
          </AdminQueryState>
          <AdminQueryState query={checklist}>
            {steps.length > 0 && <DepartmentAttention steps={steps} onSelectTab={onSelectTab} />}
          </AdminQueryState>
        </div>
        <div className='min-w-0 space-y-5'>
          {checklist.isSuccess && (
            <div className='admin-overview-surface'>
              <SetupSummary steps={steps} />
              <SetupChecklist steps={steps} onSelectTab={onSelectTab} />
            </div>
          )}
          <div
            id='admin-role-health'
            tabIndex={-1}
            className='min-w-0 rounded-lg outline-offset-4 focus-visible:outline-2 focus-visible:outline-primary'
          >
            <AdminQueryState query={watch}>
              <AdminHealthCard data={watch.data?.data} />
            </AdminQueryState>
          </div>
        </div>
      </div>
    </div>
  )
}
