import type { SubscriptionRenewalAdjustmentResponseDtoDataAdjustment } from '~/shared/api/generated/model/subscription-renewals'

export function renewalProposalNeedsEvidence(
  adjustment:
    | Pick<SubscriptionRenewalAdjustmentResponseDtoDataAdjustment, 'commitment' | 'deadline' | 'target' | 'seatsNeeded'>
    | undefined,
  choice: string | undefined,
  outcome: string,
  today: string
) {
  if (outcome === 'VENDOR_REFUSED' || outcome === 'DIFFERENT') return true
  if (!adjustment || !choice || choice === 'CANCEL') return false
  const missedAnnualDeadline = adjustment.commitment === 'ANNUAL' && today > adjustment.deadline
  return !missedAnnualDeadline && adjustment.target > adjustment.seatsNeeded.total
}
