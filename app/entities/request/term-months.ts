import { PROVISIONING_TYPE } from './enums/provisioning-type'

export type TermSubject = (typeof PROVISIONING_TYPE)[keyof typeof PROVISIONING_TYPE]

export interface TermRule {
  /** The form shows the "Thời gian dùng" field. */
  asked: boolean
  required: boolean
  maxMonths: number
}

/** Preview enforces annual K1's fixed term because requestable plans have no commitment field. */
export function termRule(subject: TermSubject | null | undefined): TermRule {
  if (!subject || subject === PROVISIONING_TYPE.K4) return { asked: false, required: false, maxMonths: 0 }
  return {
    asked: true,
    required: subject === PROVISIONING_TYPE.K3,
    maxMonths: 12
  }
}

export function readTermMonths(form: FormData): number | undefined {
  const value = String(form.get('termMonths') ?? '').trim()
  if (!value) return undefined
  const months = Number(value)
  return Number.isInteger(months) && months > 0 ? months : undefined
}

export function termMonthsPayload(months: number | undefined) {
  return months === undefined ? {} : { termMonths: months }
}

export function requestTermLabel(
  request: { termUntilYearEnd?: boolean; termMonths: number | null; expectedEndDate: string | null },
  translate: (key: 'monthsValue' | 'indefinite' | 'yearEnd', options?: { count: number }) => string,
  formatDate: (value: string) => string
) {
  if (request.termUntilYearEnd) return translate('yearEnd')
  if (request.termMonths !== null) return translate('monthsValue', { count: request.termMonths })
  if (request.expectedEndDate) return formatDate(request.expectedEndDate)
  return translate('indefinite')
}
