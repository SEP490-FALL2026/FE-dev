import { useTranslation } from 'react-i18next'
import type { PreviewResponseDtoDataPreview } from '~/shared/api/generated/model'
import { REQUEST_WAITING_REASON } from '~/entities/request/enums/request-waiting-reason'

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
      {budgets.some(([item]) => item.budgetYear !== null) && (
        <section
          className='space-y-3 rounded-md bg-surface-subtle px-4 py-3'
          aria-label={t('previewSummary.sharedInfo')}
        >
          {budgets.map(
            (group) =>
              group[0].budgetYear !== null && (
                <div key={group[0].budgetYear} className='space-y-1 text-right text-sm'>
                  {budgets.length > 1 && <p className='break-words text-xs text-muted-foreground'>{scope(group)}</p>}
                  <p className='text-muted-foreground'>{t('estimatedBudgetYear')}</p>
                  <p className='font-mono font-medium tabular-nums'>{group[0].budgetYear}</p>
                </div>
              )
          )}
        </section>
      )}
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
