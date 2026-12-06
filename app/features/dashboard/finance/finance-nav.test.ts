import { describe, expect, it } from 'vitest'
import { financeAreas, isValidFinanceTab } from './finance-nav'

describe('finance navigation', () => {
  it('keeps the documented Finance workflows reachable in navigation and direct links', () => {
    const supported = ['seat-charges', 'stock-review', 'budget-adjustments']
    const tabs = financeAreas.flatMap((area) => area.tabs.map((tab) => tab.key))
    for (const tab of supported) {
      expect(tabs).toContain(tab)
      expect(isValidFinanceTab(tab)).toBe(true)
    }
    expect(tabs).not.toContain('subscription-renewals')
    expect(tabs).not.toContain('vendor-tax')
    expect(tabs).not.toContain('policies')
    expect(isValidFinanceTab('vendor-tax')).toBe(false)
    expect(isValidFinanceTab('subscription-renewals')).toBe(false)
  })

  it('removes out-of-process spending from navigation and direct tab selection', () => {
    const tabs = financeAreas.flatMap((area) => area.tabs.map((tab) => tab.key))
    expect(tabs).not.toContain('out-of-process')
    expect(isValidFinanceTab('out-of-process')).toBe(false)
  })

  it('hides Finance budget parameters from navigation and direct tab selection', () => {
    const tabs = financeAreas.flatMap((area) => area.tabs.map((tab) => tab.key))
    expect(tabs).not.toContain('budget-parameters')
    expect(isValidFinanceTab('budget-parameters')).toBe(false)
  })
})
