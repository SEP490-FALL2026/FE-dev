import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { SuperAdminSelectTab } from '../../super-admin-nav'
import { groupDepartmentIssues, type SetupStep } from '../overview-model'

export function DepartmentAttention({ steps, onSelectTab }: { steps: SetupStep[]; onSelectTab: SuperAdminSelectTab }) {
  const { t: translate } = useTranslation('admin')
  const departments = groupDepartmentIssues(steps)

  const warningCount = departments.reduce((total, department) => total + department.warnings.length, 0)
  return (
    <section className='admin-overview-surface' aria-labelledby='admin-department-attention'>
      <header className='flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-4'>
        <h2 id='admin-department-attention' className='text-base font-semibold text-balance'>
          {translate('overview.redesign.attentionTitle')}
        </h2>
        {warningCount > 0 && (
          <span className='text-sm tabular-nums text-muted-foreground'>
            {translate('overview.redesign.departmentCount', { count: departments.length })} ·{' '}
            {translate('overview.redesign.warningCount', { count: warningCount })}
          </span>
        )}
      </header>
      {departments.length ? (
        <ul className='divide-y divide-border/60 border-t border-border/70'>
          {departments.map((department) => {
            const issues = department.warnings
              .map((warning) =>
                translate(`overview.setupWarnings.${warning}`, { defaultValue: translate('overview.warning') })
              )
              .join(' · ')
            return (
              <li key={department.code}>
                <button
                  type='button'
                  className='admin-overview-row flex min-h-11 w-full items-center gap-3 px-5 py-4 text-left text-sm hover:bg-primary-soft/60'
                  aria-label={translate('overview.redesign.reviewDepartment', { name: department.name })}
                  aria-description={issues}
                  onClick={() => onSelectTab('departments', { departmentCode: department.code })}
                >
                  <span className='grid min-w-0 flex-1 gap-1'>
                    <span className='flex min-w-0 items-baseline gap-2'>
                      <span className='font-medium [overflow-wrap:anywhere]' title={department.name}>
                        {department.name}
                      </span>
                      <span
                        className='max-w-[40%] shrink-0 truncate text-right text-xs tabular-nums text-muted-foreground'
                        title={department.code}
                      >
                        {department.code}
                      </span>
                    </span>
                    <span className='text-pretty text-muted-foreground'>{issues}</span>
                  </span>
                  <ChevronRight aria-hidden strokeWidth={1.5} className='size-4 shrink-0 text-primary-ink' />
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p role='status' className='flex items-center gap-2 px-5 pb-5 text-sm text-muted-foreground'>
          {translate('overview.redesign.noDepartmentWarnings')}
        </p>
      )}
    </section>
  )
}
