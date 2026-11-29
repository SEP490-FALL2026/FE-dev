import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { PoolCostBreakdown } from './components/pool-cost-breakdown'

const money = (amount: string) => ({ amount, currency: 'VND' })
beforeEach(async () => {
  await setAppLanguage('en', false)
})

it('keeps missing idle cost unavailable and preserves signed invoice variance without recomputing money', () => {
  render(
    <PoolCostBreakdown
      pool={{
        idleCost: null,
        invoiceVariance: money('-9007199254740993.25'),
        invoiceVarianceInReview: money('120'),
        deviceLotPurchases: money('0'),
        replacementKeys: money('30')
      }}
    />
  )
  expect(screen.getByText('Not available')).toBeInTheDocument()
  expect(screen.getByText(/-.*9,007,199,254,740,993\.25/)).toBeInTheDocument()
  expect(screen.getByText(/In review:.*120/)).toBeInTheDocument()
  expect(screen.getByText('Device license lot purchases')).toBeInTheDocument()
})
