import { useTranslation } from 'react-i18next'
import { useDashboardFormat } from '../../../dashboard-ui'
import { groupDepartmentIssues, organizationFacts, setupProgress, type SetupStep } from '../overview-model'

export function SetupSummary({ steps }: { steps: SetupStep[] }) {
  const { t: translate } = useTranslation('admin')
  const { formatNumber } = useDashboardFormat()
  const progress = setupProgress(steps)
  const facts = organizationFacts(steps)
  const departments = groupDepartmentIssues(steps)
  return (
    <div>
      <section className='space-y-3 p-4' aria-label={translate('overview.redesign.readiness')}>
        <div className='flex flex-wrap items-start justify-between gap-3'>
          <div className='min-w-0 flex-1 basis-56'>
            <h2 className='text-base font-semibold leading-tight tracking-tight [text-wrap:balance]'>
              {translate(
                progress.total && progress.complete === progress.total
                  ? 'overview.redesign.readyTitle'
                  : 'overview.redesign.inProgressTitle'
              )}
            </h2>
            <p className='mt-1 text-sm leading-relaxed text-muted-foreground'>
              {progress.total
                ? translate('overview.redesign.progressSummary', { complete: progress.complete, total: progress.total })
                : translate('overview.redesign.noProgress')}
            </p>
          </div>
          {progress.percent !== null && (
            <p className='shrink-0 text-right font-mono text-xl font-semibold tabular-nums'>
              {translate('overview.redesign.percent', { value: progress.percent })}
            </p>
          )}
        </div>
        {progress.percent !== null && (
          <div
            role='progressbar'
            aria-label={translate('overview.redesign.progressLabel')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
            aria-valuetext={translate('overview.redesign.progressSummary', {
              complete: progress.complete,
              total: progress.total
            })}
            className='h-1.5 overflow-hidden rounded-sm bg-surface-subtle'
          >
            <div className='h-full bg-primary' style={{ width: `${progress.percent}%` }} />
          </div>
        )}
      </section>
      <dl className='grid divide-y divide-border/60 border-y border-border/70 bg-surface-subtle/60 @2xl:grid-cols-3 @2xl:divide-x @2xl:divide-y-0'>
        {[
          { label: translate('overview.facts.activeDepartments'), value: facts?.activeDepartments },
          { label: translate('overview.facts.activeEmployees'), value: facts?.activeEmployees },
          {
            label: translate('overview.redesign.departmentsNeedingAttention'),
            value: steps.length ? departments.length : undefined
          }
        ].map(({ label, value }) => (
          <div
            key={label}
            className='flex items-center justify-between gap-3 px-4 py-3 @2xl:flex-col @2xl:items-stretch'
          >
            <dt className='text-sm text-muted-foreground'>{label}</dt>
            <dd className='text-right font-mono text-base font-semibold tabular-nums'>
              {value === undefined ? translate('overview.redesign.notReported') : formatNumber(value)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
