import type { PreviewResponseDtoDataPreviewCostEstimate } from '~/shared/api/generated/model/access-requests'

export function costEstimateWithoutTaxProfile(amount: {
  amount: string
  currency: string
}): PreviewResponseDtoDataPreviewCostEstimate {
  const zero = { amount: '0', currency: amount.currency }
  return {
    label: 'NO_PROFILE',
    basis: 'NO_PROFILE',
    taxGroup: null,
    preTax: amount,
    tax: zero,
    deductibleTax: zero,
    nonDeductibleTax: zero,
    estimatedCost: amount,
    totalPayable: amount
  }
}
