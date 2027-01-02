import { useId, useState } from 'react'
import { ArrowRight, Check, ChevronDown, CircleDashed, LockKeyhole, Minus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { SuperAdminSelectTab } from '../../super-admin-nav'
import { adminButtonClass } from '../../shared/components/admin-form'
import { AdminEmpty } from '../../shared/components/admin-query-state'
import { useDashboardFormat } from '../../../dashboard-ui'
import type { SetupStep } from '../overview-model'
import { SETUP_STATUS } from '../enums/setup-status'

function SetupStage({ step, onSelectTab }: { step: SetupStep; onSelectTab: SuperAdminSelectTab }) {
  const { t: translate } = useTranslation('admin')
  const { formatNumber } = useDashboardFormat()
  const [open, setOpen] = useState(false)
  const sectionId = useId()
  const triggerId = useId()
  const done = step.status === SETUP_STATUS.DONE
  const unavailable = !Object.values(SETUP_STATUS).includes(step.status)
  const Icon = done ? Check : unavailable ? Minus : step.status === SETUP_STATUS.BLOCKED ? LockKeyhole : CircleDashed
  const facts = 'facts' in step ? step.facts : undefined
  const stats: Array<[string, number]> = []
  if (facts && 'applications' in facts) stats.push([translate('overview.redesign.applications'), facts.applications])
  if (facts && 'plans' in facts)
    stats.push(
      [translate('overview.redesign.plans'), facts.plans],
      [translate('overview.redesign.subscriptions'), facts.subscriptions]
    )
  if (facts && 'assignments' in facts) stats.push([translate('overview.redesign.assignments'), facts.assignments])
  if (facts && 'initialRecords' in facts)
    stats.push(
      [translate('overview.facts.initialRecords'), facts.initialRecords],
      [translate('overview.facts.signaturesMissing'), facts.signaturesMissing]
    )
  if (facts && 'activeDepartments' in facts)
    stats.push(
      [translate('overview.facts.activeDepartments'), facts.activeDepartments],
      [translate('overview.facts.activeEmployees'), facts.activeEmployees],
      [translate('overview.facts.departmentsWithoutCostCenter'), facts.departmentsWithoutCostCenter]
    )
  return (
    <li>
      <button
        type='button'
        id={triggerId}
        aria-expanded={open}
        aria-controls={open ? sectionId : undefined}
        onClick={() => setOpen(!open)}
        className='admin-overview-row flex min-h-12 w-full items-center gap-3 px-5 py-3 text-left hover:bg-surface-subtle'
      >
        <Icon
          aria-hidden
          strokeWidth={1.75}
          className={`size-4 shrink-0 ${done ? 'text-success-ink' : unavailable ? 'text-muted-foreground' : 'text-primary-ink'}`}
        />
        <span className='min-w-0 flex-1 text-sm'>
          <span id={`${triggerId}-title`} className={done ? '' : 'font-medium'}>
            {translate(`overview.stepNames.${step.step}`, { defaultValue: translate('overview.unknownStep') })}
          </span>
          <span className={done ? 'sr-only' : 'mt-0.5 block text-xs text-muted-foreground'}>
            {translate(`overview.setupStates.${step.status}`, { defaultValue: translate('unknown') })}
          </span>
        </span>
        <ChevronDown
          aria-hidden
          strokeWidth={1.5}
          className={`size-4 shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div
          role='region'
          id={sectionId}
          aria-labelledby={`${triggerId}-title`}
          className='mx-3 mb-3 space-y-3 rounded-md bg-surface-subtle px-3 py-4'
        >
          {!!stats.length && (
            <dl className='grid gap-2'>
              {stats.map(([label, value]) => (
                <div key={label} className='flex items-start justify-between gap-4 text-sm'>
                  <dt className='text-muted-foreground'>{label}</dt>
                  <dd className='text-right font-medium tabular-nums'>{formatNumber(value)}</dd>
                </div>
              ))}
            </dl>
          )}
          {facts && 'closed' in facts && (
            <p className='text-sm text-muted-foreground'>
              {translate(facts.closed ? 'overview.redesign.baselineClosed' : 'overview.redesign.baselineOpen')}
            </p>
          )}
          {step.reasons.map((reason) => (
            <p key={reason} className='text-sm leading-relaxed text-muted-foreground'>
              {translate(`overview.setupReasons.${reason}`, { defaultValue: translate('overview.missing') })}
            </p>
          ))}
          <p className='text-xs font-medium text-muted-foreground'>
            {translate(
              unavailable
                ? 'overview.redesign.unreleasedStage'
                : step.step === 1
                  ? 'overview.redesign.ownerSuperAdmin'
                  : 'overview.redesign.ownerItAdmin'
            )}
          </p>
          {step.step === 1 && step.reasons.includes('NO_DEPARTMENT') && (
            <button
              type='button'
              className={adminButtonClass}
              onClick={() => onSelectTab('departments', { action: 'create' })}
            >
              {translate('overview.redesign.createDepartment')}
              <ArrowRight aria-hidden strokeWidth={1.5} className='size-4' />
            </button>
          )}
          {step.step === 1 &&
            (step.reasons.includes('NO_EMPLOYEE') || (facts && 'latestImport' in facts && facts.latestImport)) && (
              <button
                type='button'
                className={adminButtonClass}
                onClick={() =>
                  onSelectTab('personnel', {
                    section: 'imports',
                    ...(facts && 'latestImport' in facts && facts.latestImport
                      ? { importId: facts.latestImport.id }
                      : {})
                  })
                }
              >
                {translate(
                  facts && 'latestImport' in facts && facts.latestImport
                    ? 'overview.redesign.reviewImport'
                    : 'overview.redesign.importEmployees'
                )}
                <ArrowRight aria-hidden strokeWidth={1.5} className='size-4' />
              </button>
            )}
        </div>
      )}
    </li>
  )
}

export function SetupChecklist({ steps, onSelectTab }: { steps: SetupStep[]; onSelectTab: SuperAdminSelectTab }) {
  const { t: translate } = useTranslation('admin')
  return (
    <section className='border-t border-border/70' aria-label={translate('overview.checklist')}>
      {steps.length ? (
        <ol className='divide-y divide-border/60'>
          {steps.map((step) => (
            <SetupStage key={step.step} step={step} onSelectTab={onSelectTab} />
          ))}
        </ol>
      ) : (
        <AdminEmpty />
      )}
    </section>
  )
}
