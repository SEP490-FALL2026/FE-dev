import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, it } from 'vitest'
import type { PreviewResponseDtoDataPreviewCostEstimate } from '~/shared/api/generated/model/access-requests/previewResponseDtoDataPreviewCostEstimate'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { RequestCostEstimate } from '~/entities/request/components/request-cost-estimate'
import { AssessmentFinancials } from '~/entities/request/components/assessment-financials'
import { accessRequest, costEstimate, requestPreview } from '../../../../test/fixtures/employee-api'
import { requestAssessment } from '../../../../test/fixtures/employee-overview-assessment'
import { LiveRequestPreview } from './software-request/components/live-request-preview'
import { EmployeeRequestSpend } from './my-requests/components/employee-request-spend'
import { EmployeeTicketSoftwareItem } from './my-requests/components/employee-ticket-software-item'

const zero = { amount: '0', currency: 'VND' }
const noPrice: PreviewResponseDtoDataPreviewCostEstimate = {
  basis: 'NO_PRICE',
  label: 'NO_PRICE',
  taxGroup: null,
  preTax: zero,
  tax: zero,
  deductibleTax: zero,
  nonDeductibleTax: zero,
  estimatedCost: zero,
  totalPayable: zero
}
const blockedRequest = {
  ...accessRequest,
  spend: {
    stage: 'BLOCKED',
    blockedReasons: ['RESERVE_DRAW_OVER_CAP'],
    overBy: { amount: '999999999', currency: 'VND' },
    refusalReason: null,
    reserveDraw: { amount: '13000000', currency: 'VND' },
    reserveDrawCap: { amount: '10000000', currency: 'VND' }
  }
} satisfies typeof accessRequest

beforeEach(() => setAppLanguage('en', false))

it.each([
  ['en', 'NO_PRICE', 'No price yet'],
  ['en', 'NOT_APPLICABLE', 'Not applicable'],
  ['vi', 'NO_PRICE', 'Chưa có giá'],
  ['vi', 'NOT_APPLICABLE', 'Không áp dụng']
] as const)('shows the %s %s label instead of zero or the fallback price', async (language, basis, label) => {
  await setAppLanguage(language, false)
  render(
    <MemoryRouter>
      <LiveRequestPreview
        preview={{ ...requestPreview, costEstimate: { ...noPrice, basis, label: basis } }}
        termAsked
      />
    </MemoryRouter>
  )
  expect(screen.getByText(label)).toBeVisible()
  expect(screen.queryByText(/₫|VND|USD|9,007/)).not.toBeInTheDocument()
})

it('keeps an actual zero price visible and uses the server amount without recalculating', () => {
  const { rerender } = render(<RequestCostEstimate estimate={{ ...costEstimate, estimatedCost: zero }} />)
  expect(screen.getByText('0 VND')).toBeVisible()
  expect(screen.queryByText('No price yet')).not.toBeInTheDocument()
  rerender(<RequestCostEstimate estimate={costEstimate} />)
  expect(screen.getByText(/9,007,199,254,740,993\.25/)).toBeVisible()
})

it('explains zero estimated tax without hiding the priced cost when a tax profile is missing', () => {
  render(<RequestCostEstimate estimate={{ ...costEstimate, basis: 'NO_PROFILE', label: 'NO_PROFILE' }} />)
  expect(screen.getByText('No tax profile — estimated tax is zero')).toBeVisible()
  expect(screen.getByText(/9,007,199,254,740,993\.25/)).toBeVisible()
})

it('does not show an amount for an unknown future estimate basis', () => {
  const estimate = JSON.parse(JSON.stringify({ ...costEstimate, basis: 'FUTURE_BASIS' }))
  render(<RequestCostEstimate estimate={estimate} />)
  expect(screen.getByText('Not available')).toBeVisible()
  expect(screen.queryByText(/9,007/)).not.toBeInTheDocument()
})

it('does not turn an unpriced IT assessment into two zero monetary estimates', () => {
  render(<AssessmentFinancials assessment={{ ...requestAssessment, quote: null, costEstimate: noPrice }} />)
  expect(screen.getByText('No price yet')).toBeVisible()
  expect(screen.queryByText(/₫|VND|USD/)).not.toBeInTheDocument()
})

it('shows the server reserve draw, cap and blocking reason without revealing other budget amounts', () => {
  render(<EmployeeRequestSpend request={blockedRequest} />)
  expect(screen.getByText('The reserve draw exceeds 20% of the department reserve')).toBeVisible()
  expect(screen.getByText(/13,000,000/)).toBeVisible()
  expect(screen.getByText(/10,000,000/)).toBeVisible()
  expect(screen.queryByText(/999,999,999|50,000,000/)).not.toBeInTheDocument()
})

it.each(['reserveDraw', 'reserveDrawCap'] as const)('hides reserve amounts when %s is withheld', (field) => {
  render(<EmployeeRequestSpend request={{ ...blockedRequest, spend: { ...blockedRequest.spend, [field]: null } }} />)
  expect(screen.queryByText('Reserve draw')).not.toBeInTheDocument()
  expect(screen.queryByText('Reserve draw cap')).not.toBeInTheDocument()
  expect(screen.queryByText(/13,000,000|10,000,000/)).not.toBeInTheDocument()
  expect(screen.getByText('The reserve draw exceeds 20% of the department reserve')).toBeVisible()
})

it('keeps a zero reserve cap visible when the server explicitly returns it', () => {
  render(
    <EmployeeRequestSpend request={{ ...blockedRequest, spend: { ...blockedRequest.spend, reserveDrawCap: zero } }} />
  )
  expect(screen.getByText('Reserve draw cap')).toBeVisible()
  expect(screen.getByText('0 VND')).toBeVisible()
})

it('shows reserve blocking information on the affected software item of a ticket', () => {
  render(<EmployeeTicketSoftwareItem request={blockedRequest}>{null}</EmployeeTicketSoftwareItem>)
  expect(screen.getByText('The reserve draw exceeds 20% of the department reserve')).toBeVisible()
  expect(screen.getByText('Reserve draw cap')).toBeVisible()
})
