import { describe, expect, it } from 'vitest'
import { financeAreas, isValidFinanceTab } from './finance-nav'

describe('finance navigation', () => {
  it('keeps the documented Finance workflows reachable in navigation and direct links', () => {
    const supported = ['out-of-process', 'seat-charges', 'budget-adjustments', 'budget-parameters', 'policies']
    const tabs = financeAreas.flatMap((area) => area.tabs.map((tab) => tab.key))
    for (const tab of supported) {
      expect(tabs).toContain(tab)
      expect(isValidFinanceTab(tab)).toBe(true)
    }
    expect(tabs).not.toContain('subscription-renewals')
    expect(tabs).not.toContain('vendor-tax')
    expect(isValidFinanceTab('vendor-tax')).toBe(false)
    expect(isValidFinanceTab('subscription-renewals')).toBe(false)
  })
})
