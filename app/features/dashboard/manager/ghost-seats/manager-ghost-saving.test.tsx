import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import type { RecommendationResponseDtoDataRecommendation } from '~/shared/api/generated/model/ghost-seats'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ManagerGhostSaving } from './components/manager-ghost-saving'

const saving: NonNullable<RecommendationResponseDtoDataRecommendation['potentialSaving']> = {
  monthlyAmountMinor: '900719925474099325',
  amountAtPointMinor: '120000',
  currency: 'USD',
  realisableAt: 'RENEWAL',
  realisableOn: '2027-02-15'
}
beforeEach(() => setAppLanguage('en', false))

function mount(value: RecommendationResponseDtoDataRecommendation['potentialSaving']) {
  render(
    <dl>
      <ManagerGhostSaving saving={value} />
    </dl>
  )
}

it.each([
  ['en', '9,007,199,254,740,993.25', 'Potentially available from', 'Estimate only.'],
  ['vi', '9.007.199.254.740.993,25', 'Có thể tiết kiệm từ', 'Chỉ là ước tính.']
] as const)('shows the exact monthly estimate and backend saving date in %s', async (language, amount, date, hint) => {
  await setAppLanguage(language, false)
  mount(saving)
  expect(screen.getByText((text) => text.includes(amount))).toBeVisible()
  expect(screen.getByText(new RegExp(date))).toBeVisible()
  expect(screen.getByText(new RegExp(hint))).toBeVisible()
  expect(screen.queryByText(/1,200|1\.200/)).not.toBeInTheDocument()
})

it.each([null, { ...saving, monthlyAmountMinor: null }, { ...saving, currency: null }])(
  'does not fabricate a monthly saving when the estimate or currency is withheld',
  (value) => {
    mount(value)
    expect(screen.queryByText('Potential monthly saving')).not.toBeInTheDocument()
    expect(screen.queryByText(/Potentially available from/)).not.toBeInTheDocument()
  }
)

it('preserves a genuine zero estimate', () => {
  mount({ ...saving, monthlyAmountMinor: '0' })
  expect(screen.getByText('$0.00')).toBeVisible()
})

it.each([
  { ...saving, realisableAt: 'UNKNOWN' as const },
  { ...saving, realisableAt: 'NEVER' as const },
  { ...saving, amountAtPointMinor: null },
  { ...saving, realisableOn: null }
])('hides the date when BE has not confirmed a saving point', (value) => {
  mount(value)
  expect(screen.getByText('Potential monthly saving')).toBeVisible()
  expect(screen.queryByText(/Potentially available from/)).not.toBeInTheDocument()
})
