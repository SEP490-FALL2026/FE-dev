import type { QueuePageResponseDtoDataItemsItem } from '~/shared/api/generated/model/ghost-seats/queuePageResponseDtoDataItemsItem'
import { GHOST_CONFIDENCE, GHOST_GROUP } from './enums/ghost-seat'

// Evidence is an open object in Swagger. Read only fields permitted in a department head's view.
export function otherAccountDays({ group, evidence }: Pick<QueuePageResponseDtoDataItemsItem, 'group' | 'evidence'>) {
  if (group !== GHOST_GROUP.G3 && group !== GHOST_GROUP.G4) return null
  const days = evidence?.otherAccountDays
  return typeof days === 'number' && Number.isSafeInteger(days) && days >= 0 ? days : null
}

export function evidenceConfidence(value: unknown) {
  if (!value || typeof value !== 'object' || !('level' in value)) return undefined
  return Object.values(GHOST_CONFIDENCE).find((level) => level === value.level)
}

export function evidenceSaving(value: unknown) {
  if (!value || typeof value !== 'object' || !('monthlyAmountMinor' in value) || !('currency' in value)) return null
  const { monthlyAmountMinor, currency } = value
  if (
    typeof monthlyAmountMinor !== 'string' ||
    !/^\d+$/.test(monthlyAmountMinor) ||
    typeof currency !== 'string' ||
    !/^[A-Z]{3}$/.test(currency)
  )
    return null
  return { monthlyAmountMinor, currency }
}
