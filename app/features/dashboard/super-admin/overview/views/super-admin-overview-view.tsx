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
import { SetupChecklist } from '../components/setup-checklist'
import '../overview.css'

export function SuperAdminOverviewView({ onSelectTab }: { onSelectTab: SuperAdminSelectTab }) {
  const { t: translate } = useTranslation('admin')
  const { formatDate } = useDashboardFormat()
  const dashboard = useSuperAdminDashboardGet()
  const checklist = useOnboardingChecklistGet()
  const watch = useSuperAdminWatchGet()
  const steps = checklist.data?.data?.steps ?? []
  const refreshing = checklist.isFetching || watch.isFetching || dashboard.isFetching
  return (
    <div className='@container space-y-5'>
      <header className='flex items-center justify-between gap-3'>
        <h1 className='text-xl font-semibold leading-tight tracking-tight text-balance sm:text-2xl'>
          {translate('overview.metrics.title')}
        </h1>
        {dashboard.data?.data && (
          <p className='ml-auto hidden text-right text-xs text-muted-foreground @2xl:block'>
            {translate('overview.metrics.asOf', { date: formatDate(dashboard.data.data.asOf) })}
          </p>
        )}
        <button
          type='button'
          className={`${adminButtonClass} shrink-0`}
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
          {translate('overview.redesign.refresh')}
        </button>
      </header>
      <AdminQueryState query={dashboard}>
        {dashboard.data?.data ? (
          <DashboardMetrics {...dashboard.data.data} onSelectTab={onSelectTab} />
        ) : (
          <p role='status'>{translate('overview.metrics.missing')}</p>
        )}
      </AdminQueryState>
      <AdminQueryState query={checklist}>
        <DepartmentAttention steps={steps} onSelectTab={onSelectTab} />
      </AdminQueryState>
      <div className='grid items-start gap-5 @2xl:grid-cols-[minmax(0,1.6fr)_minmax(16rem,1fr)]'>
        {checklist.isSuccess && (
          <div className='admin-overview-surface min-w-0 rounded-lg'>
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
  )
}
