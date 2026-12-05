const stockCalendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: 'numeric'
})

export const stockMinimumMonth = '2000-01'

export function lastClosedStockMonth(now: Date) {
  const parts = stockCalendar.formatToParts(now)
  const year = Number(parts.find((part) => part.type === 'year')?.value)
  const month = Number(parts.find((part) => part.type === 'month')?.value)
  if (month === 1) return `${year - 1}-12`
  return `${year}-${String(month - 1).padStart(2, '0')}`
}

export function stockMonthLabel(month: string, language: string) {
  return new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${month}-01`)
  )
}

export function stockPercent(value: string | null, language: string) {
  return value === null
    ? '—'
    : new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 2 }).format(Number(value) / 100)
}

export function stockSubjectName(subject: { applicationName: string | null; planName: string | null }) {
  return [...new Set([subject.applicationName, subject.planName].filter(Boolean))].join(' · ')
}

export function stockPersonName(person: { fullName: string; employeeCode: string } | null) {
  return person ? `${person.fullName} (${person.employeeCode})` : '—'
}
