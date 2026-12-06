import { formatItMonth } from '../shared/hooks/use-it-format'

const firstMonth = '2000-01'
const lastSupportedMonth = '2100-12'

function monthKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

export function latestEndedStockMonth(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: 'numeric'
  }).formatToParts(now)
  const year = Number(parts.find(({ type }) => type === 'year')?.value)
  const month = Number(parts.find(({ type }) => type === 'month')?.value)
  const ended = month === 1 ? monthKey(year - 1, 12) : monthKey(year, month - 1)
  return ended > lastSupportedMonth ? lastSupportedMonth : ended
}

export function isEndedStockMonth(value: string | null, latest: string): value is string {
  return !!value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value >= firstMonth && value <= latest
}

export function stockMonthOptions(latest: string) {
  const [year, month] = latest.split('-').map(Number)
  const options = []
  for (let index = year * 12 + month - 1; index >= 2000 * 12; index--) {
    const value = monthKey(Math.floor(index / 12), (index % 12) + 1)
    options.push({ value, label: formatItMonth(value) })
  }
  return options
}
