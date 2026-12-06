import { TransferChallengeBodyDtoKind } from '~/shared/api/generated/model/budget-adjustments'

export const BUDGET_TRANSFER_KIND = {
  TRANSFER: TransferChallengeBodyDtoKind.TRANSFER,
  TO_SHARED_POOL: TransferChallengeBodyDtoKind.TO_SHARED_POOL,
  FROM_SHARED_POOL: TransferChallengeBodyDtoKind.FROM_SHARED_POOL
} as const

export type BudgetTransferKind = (typeof BUDGET_TRANSFER_KIND)[keyof typeof BUDGET_TRANSFER_KIND]

export function isBudgetTransfer(kind: string): kind is BudgetTransferKind {
  return Object.values(BUDGET_TRANSFER_KIND).some((transferKind) => transferKind === kind)
}

export function poolTransferSide(kind: string): 'from' | 'to' | undefined {
  if (kind === BUDGET_TRANSFER_KIND.FROM_SHARED_POOL) return 'from'
  if (kind === BUDGET_TRANSFER_KIND.TO_SHARED_POOL) return 'to'
}
