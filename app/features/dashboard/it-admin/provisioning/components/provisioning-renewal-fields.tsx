import type { ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { ItField, itInputClass } from '../../shared/components/it-form'
import { K1ChecklistFields, type K1ChecklistTicks } from './k1-checklist-fields'

export function ProvisioningRenewalFields({
  paidThroughOn,
  setPaidThroughOn,
  accessState,
  setAccessState,
  accessEvidence,
  setAccessEvidence,
  k1Template,
  k1Ticks,
  setK1Ticks
}: {
  paidThroughOn: string
  setPaidThroughOn: (value: string) => void
  accessState: 'CUT' | 'UNTIL_PAID_END'
  setAccessState: (value: 'CUT' | 'UNTIL_PAID_END') => void
  accessEvidence: string
  setAccessEvidence: (value: string) => void
  k1Template: ComponentProps<typeof K1ChecklistFields>['template'] | null
  k1Ticks: K1ChecklistTicks
  setK1Ticks: (value: K1ChecklistTicks) => void
}) {
  const { t: translate } = useTranslation('itProvisioning')
  return (
    <>
      <ItField label={translate('paidThroughOn')} hint={translate('fieldHints.paidThroughOn')}>
        <input
          required
          type='date'
          className={itInputClass}
          value={paidThroughOn}
          onChange={(event) => setPaidThroughOn(event.target.value)}
        />
      </ItField>
      <ItChoiceSelect
        label={translate('accessState')}
        value={accessState}
        options={(['UNTIL_PAID_END', 'CUT'] as const).map((value) => ({
          value,
          label: translate(`values.${value}`)
        }))}
        onChange={(value) => {
          if (value === 'UNTIL_PAID_END' || value === 'CUT') setAccessState(value)
        }}
      />
      {accessState === 'CUT' && (
        <ItField label={translate('accessEvidence')} hint={translate('fieldHints.accessEvidence')}>
          <textarea
            required
            maxLength={2000}
            className={itInputClass}
            placeholder={translate('placeholders.accessEvidence')}
            value={accessEvidence}
            onChange={(event) => setAccessEvidence(event.target.value)}
          />
        </ItField>
      )}
      {k1Template && <K1ChecklistFields template={k1Template} ticks={k1Ticks} onChange={setK1Ticks} />}
    </>
  )
}
