import type { GhostSeatDecisionBodyDto } from '~/shared/api/generated/model'
import type { PolicyChecklistBody } from '~/entities/policy/hooks/use-policy-checklist'
import { organizationToday } from '~/shared/lib/organization-today'
import { GHOST_CHOICE, GHOST_STATE } from './enums/ghost-seat'

export function canDecideGhostSeat(state: string) {
  return state === GHOST_STATE.AWAITING_DECISION || state === GHOST_STATE.RETURNED_TO_HEAD
}
export function ghostExemptionRange() {
  const today = new Date(organizationToday() + 'T00:00:00Z')
  const tomorrow = new Date(today)
  tomorrow.setUTCDate(today.getUTCDate() + 1)
  const anniversary = new Date(today)
  anniversary.setUTCFullYear(today.getUTCFullYear() + 1)
  // February 29 rolls forward to March 1 in a non-leap year.
  if (anniversary.getUTCMonth() !== today.getUTCMonth()) anniversary.setUTCDate(0)
  return { min: tomorrow.toISOString().slice(0, 10), max: anniversary.toISOString().slice(0, 10) }
}

function validExemptionDate(until?: string) {
  if (!until) return false
  const { min, max } = ghostExemptionRange()
  const date = new Date(until + 'T00:00:00Z')
  return until >= min && until <= max && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === until
}

export function canSubmitGhostDecision(
  choice: GhostSeatDecisionBodyDto['choice'],
  hasNo: boolean,
  checklist: PolicyChecklistBody | undefined,
  reason: string,
  exemptUntil?: string
) {
  return (
    !!checklist &&
    reason.trim().length >= 3 &&
    reason.trim().length <= 1000 &&
    (choice !== GHOST_CHOICE.EXEMPT || validExemptionDate(exemptUntil)) &&
    (!hasNo || choice === GHOST_CHOICE.RECLAIM)
  )
}
