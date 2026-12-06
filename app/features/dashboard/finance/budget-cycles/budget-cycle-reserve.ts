import { isValidMoneyAmount } from '~/shared/lib/money'

export function cycleReserveIssue(reserve: string, ceiling: string, legacyReserveLimit: boolean) {
  if (!reserve) return null
  if (reserve.length > 40 || (!/^0+(?:\.0+)?$/.test(reserve) && !isValidMoneyAmount(reserve))) return 'fieldInvalid'
  if (!isValidMoneyAmount(ceiling)) return null
  if (legacyReserveLimit && Number(reserve) * 10 > Number(ceiling) * 3) return 'budgetCycle.legacyReserveLimit'
  if (Number(reserve) > Number(ceiling)) return 'budgetCycle.reserveOverCeiling'
  return null
}
