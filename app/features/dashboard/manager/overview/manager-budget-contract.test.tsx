import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ManagerBudgetUsage } from './components/manager-budget-chart'
import { calculateBudgetShares } from './budget-shares'

const money = (amount: string) => ({ amount, currency: 'VND' })
const figures = {
  total: money('1000'),
  spent: money('200'),
  committed: money('100'),
  pending: money('50'),
  runningUncommitted: money('250'),
  remaining: money('400'),
  overBudget: false
}

beforeEach(() => setAppLanguage('en', false))

it('includes running uncommitted costs in the existing chart and uses the server remaining amount', () => {
  render(<ManagerBudgetUsage {...figures} />)
  expect(screen.getByText('Running uncommitted cost')).toBeVisible()
  expect(screen.getByText('40%')).toBeVisible()
  expect(screen.queryByText('Ratio unavailable')).not.toBeInTheDocument()
})

it('keeps missing figures unavailable rather than silently treating them as zero', () => {
  render(<ManagerBudgetUsage {...figures} runningUncommitted={null} />)
  expect(screen.getByText('Ratio unavailable')).toBeVisible()
  expect(screen.getByText('Not available')).toBeVisible()
  expect(screen.queryByText('40%')).not.toBeInTheDocument()
})

it('does not calculate a misleading ratio across currencies', () => {
  render(<ManagerBudgetUsage {...figures} runningUncommitted={{ amount: '250', currency: 'USD' }} />)
  expect(screen.getByText('Ratio unavailable')).toBeVisible()
})

it('preserves exact large decimal amounts while calculating chart proportions', () => {
  expect(calculateBudgetShares(money('9007199254740993.25'), [money('9007199254740993'), money('0.25')])).toEqual([
    { percent: 99.999999, positive: true },
    { percent: 0, positive: true }
  ])
})

it('shows the server shortfall without inventing positive chart shares', () => {
  render(<ManagerBudgetUsage {...figures} remaining={money('-50')} overBudget />)
  expect(screen.getByText('Over budget')).toBeVisible()
  expect(screen.queryByText('40%')).not.toBeInTheDocument()
})
