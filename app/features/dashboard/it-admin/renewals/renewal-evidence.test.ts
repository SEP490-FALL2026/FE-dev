import { describe, expect, it } from 'vitest'
import { renewalProposalNeedsEvidence } from './renewal-evidence'

const adjustment = {
  commitment: 'ANNUAL' as const,
  deadline: '2026-12-05',
  target: 10,
  seatsNeeded: { total: 8, heldPastRenewal: 8, pendingContinuations: 0, approvedAwaitingGrant: 0 }
}

describe('PR #157 renewal proof requirements', () => {
  it('requires proof for vendor minimum excess through the annual cancellation deadline', () => {
    expect(renewalProposalNeedsEvidence(adjustment, 'RENEW', 'AS_DECIDED', '2026-12-05')).toBe(true)
  })
  it('does not block a late annual result for minimum proof after the deadline', () => {
    expect(renewalProposalNeedsEvidence(adjustment, 'RENEW', 'AS_DECIDED', '2026-12-06')).toBe(false)
  })
  it.each(['VENDOR_REFUSED', 'DIFFERENT'])('requires proof for %s even after the deadline', (outcome) => {
    expect(renewalProposalNeedsEvidence(adjustment, 'CANCEL', outcome, '2026-12-06')).toBe(true)
  })
  it('does not require proof for an ordinary result or a confirmed cancellation', () => {
    expect(renewalProposalNeedsEvidence({ ...adjustment, target: 8 }, 'RENEW', 'AS_DECIDED', '2026-12-05')).toBe(false)
    expect(renewalProposalNeedsEvidence(adjustment, 'CANCEL', 'AS_DECIDED', '2026-12-05')).toBe(false)
  })
  it('requires vendor minimum proof on a monthly period', () => {
    expect(
      renewalProposalNeedsEvidence({ ...adjustment, commitment: 'MONTHLY' }, 'RENEW', 'AS_DECIDED', '2026-12-06')
    ).toBe(true)
  })
})
