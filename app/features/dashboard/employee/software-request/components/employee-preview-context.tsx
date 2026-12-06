import { useTranslation } from 'react-i18next'
import type { PreviewResponseDtoDataPreview } from '~/shared/api/generated/model'
import { REQUEST_WAITING_REASON } from '~/entities/request/enums/request-waiting-reason'
import { useDashboardFormat } from '../../../dashboard-ui'

type Preview = PreviewResponseDtoDataPreview

/** Group equal backend values; differing routes and limits keep their software scope. */
function groupPreviewContext(previews: Preview[], keyOf: (preview: Preview) => string) {
  const groups = new Map<string, Preview[]>()
  for (const preview of previews) {
    const key = keyOf(preview)
    const group = groups.get(key)
    if (group) group.push(preview)
    else groups.set(key, [preview])
  }
  return [...groups.values()]
}

export function EmployeePreviewContext({ previews }: { previews: Preview[] }) {
  const { t } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  const { formatDate } = useDashboardFormat()
  const limits = groupPreviewContext(previews, ({ limits }) =>
    JSON.stringify([limits.openNewCount, limits.openNewMax, limits.resetsOn])
  )
  const chains = groupPreviewContext(previews, ({ chain }) =>
    JSON.stringify(
      chain.map((step) => [
        step.sequence,
        step.kind,
        step.role,
        step.assignee?.employeeId,
        step.assignee?.fullName,
        step.waitingReason,
        step.expectedWorkingDays,
        step.explanation
      ])
    )
  )
  const budgets = groupPreviewContext(previews, ({ budgetYear }) => String(budgetYear))
  const scope = (group: Preview[]) => group.map(({ plan }) => `${plan.applicationName} · ${plan.planName}`).join('; ')
  return (
    <div className='space-y-6 border-t border-border/60 pt-5'>
      <section className='min-w-0 space-y-3' aria-label={t('previewSummary.sharedInfo')}>
        <h4 className='text-sm font-semibold'>{t('previewSummary.sharedInfo')}</h4>
        <div className='grid gap-x-8 gap-y-4 rounded-md bg-surface-subtle px-4 py-3 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
          <div className='space-y-3'>
            {limits.map((group, index) => {
              const { limits: limit } = group[0]
              const refused = group.filter(({ limits }) => limits.refusal === 'OPEN_LIMIT_REACHED')
              return (
                <div key={index} className='space-y-1 text-sm'>
                  {limits.length > 1 && <p className='break-words text-xs text-muted-foreground'>{scope(group)}</p>}
                  <p className='text-muted-foreground'>{t('previewSummary.weeklyLimit')}</p>
                  <p className='font-medium tabular-nums text-foreground'>
                    {flow('limits', {
                      open: limit.openNewCount,
                      max: limit.openNewMax,
                      date: formatDate(limit.resetsOn)
                    })}
                  </p>
                  {refused.length > 0 && (
                    <div role='status' className='space-y-1 text-warning-ink'>
                      <p>{flow('OPEN_LIMIT_REACHED')}</p>
                      {refused.length < group.length && (
                        <p className='break-words text-xs'>
                          {t('previewSummary.appliesTo', { software: scope(refused) })}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          {budgets.some((group) => group[0].budgetYear !== null) && (
            <div className='space-y-3 border-t border-border/60 pt-3 @2xl:border-t-0 @2xl:border-l @2xl:pt-0 @2xl:pl-6'>
              {budgets.map(
                (group, index) =>
                  group[0].budgetYear !== null && (
                    <div key={index} className='space-y-1 text-sm'>
                      {budgets.length > 1 && (
                        <p className='break-words text-xs text-muted-foreground'>{scope(group)}</p>
                      )}
                      <p className='text-muted-foreground'>{t('estimatedBudgetYear')}</p>
                      <p className='font-mono font-medium tabular-nums'>{group[0].budgetYear}</p>
                    </div>
                  )
              )}
            </div>
          )}
        </div>
      </section>
      <section className='min-w-0 space-y-4' aria-label={t('previewSummary.approvalFlow')}>
        <h4 className='text-sm font-semibold'>{t('previewSummary.approvalFlow')}</h4>
        {chains.map((group, index) => (
          <div key={index} className='space-y-3'>
            {chains.length > 1 && <p className='break-words text-xs text-muted-foreground'>{scope(group)}</p>}
            {group[0].chain.length ? (
              <ol className='grid gap-3 @2xl:grid-cols-2 @4xl:grid-cols-4'>
                {group[0].chain.map((step, stepIndex) => (
                  <li key={step.sequence} className='min-w-0 border-t-2 border-primary/25 pt-3 text-sm'>
                    <div className='flex min-w-0 items-start gap-2'>
                      <span
                        aria-hidden='true'
                        className='flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold tabular-nums text-primary-ink'
                      >
                        {stepIndex + 1}
                      </span>
                      <div className='min-w-0'>
                        <p className='break-words font-medium'>{t(`statuses.${step.kind}`)}</p>
                        <p className='mt-1 break-words text-muted-foreground'>
                          {step.assignee?.fullName ??
                            (step.waitingReason === REQUEST_WAITING_REASON.NO_DEPARTMENT_HEAD
                              ? flow('personnel.waitingHead')
                              : t('awaitingAssignment'))}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className='text-sm text-muted-foreground'>{t('previewSummary.flowUnavailable')}</p>
            )}
          </div>
        ))}
      </section>
    </div>
  )
}
