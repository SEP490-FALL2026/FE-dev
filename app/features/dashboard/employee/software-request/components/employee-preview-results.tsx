import { useTranslation } from 'react-i18next'
import { LiveRequestPreview } from './live-request-preview'
import { LiveGroupEligibility } from './live-group-eligibility'
import { EmployeePlanSwitchSelector } from './employee-plan-switch-selector'
import { EmployeePreviewContext } from './employee-preview-context'
import { REQUEST_COST_BASIS } from '~/entities/request/enums/request-cost-basis'
import type { useLiveRequestForm } from '../hooks/use-live-request-form'

export function EmployeePreviewResults({
  workflow,
  termAsked,
  additionalTermAsked,
  individual,
  sources,
  disabled,
  onSwitch,
  onSelectionChange
}: {
  workflow: Pick<ReturnType<typeof useLiveRequestForm>, 'previewResult' | 'members'>
  termAsked: boolean
  additionalTermAsked: boolean[]
  individual: boolean
  sources: Record<string, string>
  disabled: boolean
  onSwitch: (planId: string, source: string) => void
  onSelectionChange: (planId: string) => void
}) {
  const { t } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  const preview = workflow.previewResult
  if (!preview) return null
  const items = [preview, ...(preview.additional ?? [])]
  const previews = items.flatMap((item) => (item.preview ? [item.preview] : []))
  const sharedTaxNote =
    previews.length > 0 && previews.every((item) => item.costEstimate.basis === REQUEST_COST_BASIS.NO_PROFILE)
  const ready = previews.filter((item) => item.canSubmit).length
  return (
    <section
      className='@container min-w-0 space-y-5 rounded-lg border border-border bg-surface p-4 sm:p-5'
      aria-label={t('preview')}
    >
      <header className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <h3 className='text-base font-semibold'>{t('preview')}</h3>
          {previews.length > 0 && (
            <p className='mt-1 text-sm text-muted-foreground'>
              {t('previewSummary.softwareCount', { count: previews.length })}
            </p>
          )}
        </div>
        {previews.length > 0 && (
          <p
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium tabular-nums ${preview.canSubmit ? 'bg-success/10 text-success-ink' : 'bg-warning/10 text-warning-ink'}`}
          >
            {t('previewSummary.readyCount', { ready, total: previews.length })}
          </p>
        )}
      </header>
      {previews.length > 0 && (
        <div>
          <div
            aria-hidden='true'
            className='hidden grid-cols-[minmax(0,1fr)_7rem_12rem_8rem] gap-5 border-b border-border/60 pb-3 text-xs font-medium text-muted-foreground @3xl:grid'
          >
            <span>{t('softwareName')}</span>
            <span className='text-right'>{t('previewSummary.duration')}</span>
            <span className='text-right'>{t('estimatedCost')}</span>
            <span className='text-right'>{t('previewSummary.status')}</span>
          </div>
          <ul aria-label={t('previewSummary.softwareList')} className='divide-y divide-border/60'>
            {items.map(
              (item, index) =>
                item.preview && (
                  <LiveRequestPreview
                    key={`${item.preview.plan.planId}:${index}`}
                    preview={item.preview}
                    termAsked={index === 0 ? termAsked : additionalTermAsked[index - 1]}
                    sharedTaxNote={sharedTaxNote}
                  >
                    {individual && (
                      <EmployeePlanSwitchSelector
                        key={`${item.preview.plan.planId}:${sources[item.preview.plan.planId] ?? ''}`}
                        preview={item.preview}
                        source={sources[item.preview.plan.planId]}
                        disabled={disabled}
                        onSelectionChange={() => onSelectionChange(item.preview!.plan.planId)}
                        onConfirm={(source) => onSwitch(item.preview!.plan.planId, source)}
                      />
                    )}
                  </LiveRequestPreview>
                )
            )}
          </ul>
          {sharedTaxNote && <p className='mt-3 text-xs text-muted-foreground'>{flow('costBasis.NO_PROFILE')}</p>}
        </div>
      )}
      {previews.length > 0 && <EmployeePreviewContext previews={previews} />}
      {items.map(
        (item, index) =>
          item.groupCheck && <LiveGroupEligibility key={index} check={item.groupCheck} members={workflow.members} />
      )}
      {!preview.canSubmit && (
        <p role='status' className='border-t border-border/60 pt-4 text-sm text-warning-ink'>
          {t(
            items.some((item) => item.groupCheck?.lines.some((line) => !line.ok))
              ? 'groupInvalid'
              : 'previewSummary.reviewBeforeSubmit'
          )}
        </p>
      )}
    </section>
  )
}
