import { useTranslation } from 'react-i18next'
import { LiveRequestPreview } from './live-request-preview'
import { LiveGroupEligibility } from './live-group-eligibility'
import { EmployeePlanSwitchSelector } from './employee-plan-switch-selector'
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
  workflow: ReturnType<typeof useLiveRequestForm>
  termAsked: boolean
  additionalTermAsked: boolean[]
  individual: boolean
  sources: Record<string, string>
  disabled: boolean
  onSwitch: (planId: string, source: string) => void
  onSelectionChange: (planId: string) => void
}) {
  const { t } = useTranslation('employee')
  const preview = workflow.previewResult
  if (!preview) return null
  const items = [preview, ...(preview.additional ?? [])]
  return (
    <section className='soft-panel space-y-3 p-4 sm:p-5' aria-label={t('preview')}>
      <h3 className='section-accent font-semibold'>{t('preview')}</h3>
      {items.map((item, index) => (
        <div key={index} className={index ? 'space-y-3 border-t border-border/60 pt-4' : 'space-y-3'}>
          {index > 0 && <h4 className='font-medium'>{t('multipleSoftware.item', { position: index + 1 })}</h4>}
          {item.preview && (
            <LiveRequestPreview
              preview={item.preview}
              termAsked={index === 0 ? termAsked : additionalTermAsked[index - 1]}
            />
          )}
          {individual && item.preview && (
            <EmployeePlanSwitchSelector
              key={`${item.preview.plan.planId}:${sources[item.preview.plan.planId] ?? ''}`}
              preview={item.preview}
              source={sources[item.preview.plan.planId]}
              disabled={disabled}
              onSelectionChange={() => onSelectionChange(item.preview!.plan.planId)}
              onConfirm={(source) => onSwitch(item.preview!.plan.planId, source)}
            />
          )}
          {item.groupCheck && <LiveGroupEligibility check={item.groupCheck} members={workflow.members} />}
        </div>
      ))}
      {!preview.canSubmit && (
        <p role='status' className='text-sm text-warning-ink'>
          {t(individual ? 'cannotSubmit' : 'groupInvalid')}
        </p>
      )}
    </section>
  )
}
