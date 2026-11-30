import { expect, it } from 'vitest'
import { namespaceLoaders } from './namespace-loaders'

it.each(['vi', 'en'] as const)(
  'loads role contract labels through the production namespace loaders (%s)',
  async (language) => {
    const employee = await namespaceLoaders[language].employee()
    const finance = await namespaceLoaders[language].financeSettings()
    const common = await namespaceLoaders[language].common()
    const financeBudget = await namespaceLoaders[language].finance()
    expect(employee).toHaveProperty('deviceSoftware.title')
    expect(finance).toHaveProperty('catalogW3.workspaces')
    expect(finance).toHaveProperty('catalogW3.priceOnLines')
    expect(common).toHaveProperty('budgetCosts.unavailable')
    expect(common).toHaveProperty('notifications.messages.SEAT_LEDGER_VENDOR_RECORDED.title')
    expect(common).toHaveProperty('notifications.messages.SEAT_LEDGER_VENDOR_RECORDED.body')
    expect(financeBudget).toHaveProperty('commitmentRelease.reasons.MONTH_END')
    expect(financeBudget).toHaveProperty('commitmentRelease.reasons.YEAR_END_SEAT_MONTHS')
  }
)
