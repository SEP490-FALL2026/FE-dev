import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'

function pad2(value: number) {
  return String(value).padStart(2, '0')
}

export function formatItDate(value: string): string {
  if (!value) return ''
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (dateOnly) return `${dateOnly[3]}-${dateOnly[2]}-${dateOnly[1]}`
  const monthOnly = /^(\d{4})-(\d{2})$/.exec(value.trim())
  if (monthOnly) return `${monthOnly[2]}-${monthOnly[1]}`
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return `${pad2(parsed.getDate())}-${pad2(parsed.getMonth() + 1)}-${parsed.getFullYear()}`
}

export function formatItDateTime(value: string): string {
  if (!value) return ''
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return `${pad2(parsed.getDate())}-${pad2(parsed.getMonth() + 1)}-${parsed.getFullYear()} ${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}`
}

export function formatItMonth(value: string): string {
  if (!value) return ''
  const match = /^(\d{4})-(\d{2})/.exec(value.trim())
  if (match) return `${match[2]}-${match[1]}`
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return `${pad2(parsed.getMonth() + 1)}-${parsed.getFullYear()}`
}

/** IT Admin standardized display formatter: GET dates always render as dd-mm-yyyy (and mm-yyyy for months). */
export function useItFormat() {
  const base = useWorkspaceFormat()
  return {
    ...base,
    formatDate: formatItDate,
    formatDateTime: formatItDateTime,
    formatMonthYear: formatItMonth
  }
}
