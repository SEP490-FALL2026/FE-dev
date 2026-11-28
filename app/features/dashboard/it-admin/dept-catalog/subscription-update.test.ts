import { expect, it } from 'vitest'
import { buildSubscriptionUpdate } from './subscription-update'
import type { SubscriptionResponseDtoData } from '~/shared/api/generated/model/subscriptions'
const existing = (patch = {}) =>
  ({
    lines: [],
    updatedAt: '2026-11-28T10:00:00.000Z',
    ...patch
  }) as unknown as NonNullable<SubscriptionResponseDtoData>

it('never patches seat counts, primary status or responsibility on a subscription', () => {
  const form = new FormData()
  for (const [key, value] of Object.entries({
    quantity: '4',
    isPrimaryForPlanPresent: '1',
    isPrimaryForPlan: 'on',
    responsibleItAdminEmployeeId: 'other'
  }))
    form.set(key, value)
  expect(buildSubscriptionUpdate(form, existing())).toEqual({})
})
it('sends a monthly price and the opened version for a legacy subscription without lines', () => {
  const form = new FormData()
  form.set('amount', '123.45')
  const current = existing()
  expect(buildSubscriptionUpdate(form, current)).toEqual({
    monthlyUnitPrice: { amount: '123.45', currency: 'VND' },
    expectedUpdatedAt: current.updatedAt
  })
})
it('does not patch parent pricing when subscription lines exist', () => {
  const form = new FormData()
  form.set('amount', '123.45')
  expect(buildSubscriptionUpdate(form, existing({ lines: [{ id: 'line' }] }))).toEqual({})
})
it('preserves legacy billing values and unchanged nullable fields', () => {
  const form = new FormData()
  form.set('billingCycle', 'QUARTERLY')
  expect(buildSubscriptionUpdate(form, existing({ billingCycle: 'QUARTERLY' }))).toEqual({})
})
it('can clear optional vendor data using the current version', () => {
  const form = new FormData()
  form.set('originalAmount', '')
  form.set('originalCurrency', 'USD')
  form.set('vendorMinimumSeats', '')
  const current = existing({ originalPrice: { amount: '10.50', currency: 'USD' }, vendorMinimumSeats: 5 })
  expect(buildSubscriptionUpdate(form, current)).toEqual({
    originalPrice: null,
    vendorMinimumSeats: null,
    expectedUpdatedAt: current.updatedAt
  })
})
