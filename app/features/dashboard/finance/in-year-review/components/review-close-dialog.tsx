import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { FinanceField, FinanceSelect, financeInputClass } from '../../shared/components/finance-ui'
import { useCloseReviewPeriod } from '../hooks/use-in-year-actions'

const MIN_YEAR = 2000
const MAX_YEAR = 2100
const closingMonths = [3, 6, 9]
const reviewCalendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: 'numeric'
})

function currentReviewMonth() {
  const parts = reviewCalendar.formatToParts(new Date())
  return {
    year: Number(parts.find((part) => part.type === 'year')?.value),
    month: Number(parts.find((part) => part.type === 'month')?.value)
  }
}

export function ReviewCloseDialog({
  onClose,
  onClosed
}: {
  onClose: () => void
  onClosed: (periodId: string) => void
}) {
  const { t: translate } = useTranslation('financeReview')
  const today = currentReviewMonth()
  const lastQuarter = closingMonths.filter((month) => month < today.month).at(-1)
  const [year, setYear] = useState(() => String(lastQuarter ? today.year : today.year - 1))
  const [month, setMonth] = useState(() => String(lastQuarter ?? 9))
  const close = useCloseReviewPeriod((periodId) => {
    onClosed(periodId)
    onClose()
  })

  const yearNumber = Number(year)
  const yearValid = Number.isInteger(yearNumber) && yearNumber >= MIN_YEAR && yearNumber <= MAX_YEAR
  const canClose = (value: number, current: typeof today) =>
    yearNumber < current.year || (yearNumber === current.year && value < current.month)
  const ended = yearValid && closingMonths.includes(Number(month)) && canClose(Number(month), today)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!ended || close.isPending || !canClose(Number(month), currentReviewMonth())) return
    close.mutate({ data: { year: yearNumber, month: Number(month) } })
  }

  return (
    <AdminFormDialog
      title={translate('periods.closeTitle')}
      pending={close.isPending}
      submitLabel={translate('periods.closeSubmit')}
      submitDisabled={!ended}
      onClose={onClose}
      onSubmit={submit}
    >
      <p className='soft-panel px-4 py-3 text-sm leading-relaxed text-muted-foreground [text-wrap:pretty]'>
        {translate('periods.closeHint')}
      </p>
      <div className='grid gap-3 sm:grid-cols-2'>
        <FinanceField label={translate('year')} required error={yearValid ? null : translate('yearInvalid')}>
          <input
            type='number'
            inputMode='numeric'
            min={MIN_YEAR}
            max={MAX_YEAR}
            aria-invalid={!yearValid}
            placeholder={translate('ui.yearPlaceholder', { year: today.year })}
            className={`${financeInputClass} font-mono tabular-nums`}
            value={year}
            onChange={(event) => setYear(event.target.value)}
          />
        </FinanceField>
        <FinanceField
          label={translate('periods.quarter')}
          required
          error={yearValid && !ended ? translate('periods.monthNotEnded') : null}
        >
          <FinanceSelect
            value={month}
            required
            invalid={yearValid && !ended}
            placeholder={translate('periods.quarterPlaceholder')}
            onChange={(event) => setMonth(event.target.value)}
          >
            {closingMonths.map((value) => (
              <option key={value} value={value} disabled={yearValid && !canClose(value, today)}>
                {translate('periods.quarterName', { quarter: value / 3 })}
              </option>
            ))}
          </FinanceSelect>
        </FinanceField>
      </div>
    </AdminFormDialog>
  )
}
