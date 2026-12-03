import axios from 'axios'

export type CrossCheckMismatch = {
  requestId?: string
  employeeId?: string
  personName?: string
  requestName?: string
  heldPlans?: { planId: string; planName: string }[]
  note?: string
  questionCode: string
  heldPlanName?: string
  groupName?: string
}

export function readCrossCheck(error: unknown): CrossCheckMismatch[] | null {
  if (error instanceof NeedCrossCheckRequired) return error.items
  if (!axios.isAxiosError(error)) return null
  const failure = error.response?.data?.error
  if (failure?.code !== 'POLICY.CROSS_CHECK_UNCONFIRMED' || !Array.isArray(failure.details?.mismatches)) return null
  const items: unknown[] = failure.details.mismatches
  if (
    !items.length ||
    items.some(
      (item) => !item || typeof item !== 'object' || !('questionCode' in item) || typeof item.questionCode !== 'string'
    )
  )
    return null
  return items as CrossCheckMismatch[]
}

export class NeedCrossCheckRequired extends Error {
  constructor(public readonly items: CrossCheckMismatch[]) {
    super('POLICY.CROSS_CHECK_UNCONFIRMED')
  }
}
