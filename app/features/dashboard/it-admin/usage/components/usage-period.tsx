import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ItDateInput, ItField, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { useUsageNavigation } from '../hooks/use-usage-navigation'
import { validUsagePeriod } from '../valid-usage-period'

export function UsagePeriod() {
  const { t } = useTranslation('itDepartmentWork')
  const { params, update } = useUsageNavigation()
  const [from, setFrom] = useState(params.get('from') ?? '')
  const [to, setTo] = useState(params.get('to') ?? '')
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
  const valid = validUsagePeriod(from, to, today)
  return (
    <form
      className='field-bar flex flex-wrap gap-3'
      onSubmit={(event) => {
        event.preventDefault()
        if (valid) update({ from, to, softwarePage: undefined, overviewPage: undefined })
      }}
    >
      <ItField label={t('usage.from')}>
        <ItDateInput className={itInputClass} value={from} onChange={(event) => setFrom(event.target.value)} />
      </ItField>
      <ItField label={t('usage.to')} hint={!from && !to ? t('usage.periodHint') : undefined}>
        <ItDateInput
          className={itInputClass}
          value={to}
          onChange={(event) => setTo(event.target.value)}
          aria-invalid={!valid}
        />
      </ItField>
      <button type='submit' className={itButtonClass} disabled={!valid}>
        {t('usage.apply')}
      </button>
      {!valid && <p className='w-full text-sm text-danger'>{t('usage.invalidPeriod')}</p>}
    </form>
  )
}
