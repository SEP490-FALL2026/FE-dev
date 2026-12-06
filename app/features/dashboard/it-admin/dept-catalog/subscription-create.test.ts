import { describe, expect, it } from 'vitest'
import { buildSubscriptionCreate } from './subscription-create'

function createForm(amount: string) {
  const form = new FormData()
  form.set('kind', 'TERM')
  form.set('amount', amount)
  return form
}

describe('buildSubscriptionCreate money validation', () => {
  it('rejects amounts at or above the exclusive VND ceiling', () => {
    expect(buildSubscriptionCreate(createForm('1000000000000'), 'plan-1')).toBeUndefined()
    expect(buildSubscriptionCreate(createForm('1000000000001'), 'plan-1')).toBeUndefined()
  })

  it('accepts zero for a draft and submits the largest whole VND amount below the ceiling', () => {
    expect(buildSubscriptionCreate(createForm('0'), 'plan-1')).toMatchObject({
      monthlyUnitPrice: { amount: '0', currency: 'VND' }
    })
    expect(buildSubscriptionCreate(createForm('999999999999'), 'plan-1')).toMatchObject({
      planId: 'plan-1',
      monthlyUnitPrice: { amount: '999999999999', currency: 'VND' }
    })
  })
})

describe('subscription line seat bounds', () => {
  function lineForm(quantity: string, minimum = '') {
    const form = createForm('')
    form.set('linePlanId', 'plan-1')
    form.set('lineAmount', '190000')
    form.set('lineQuantity', quantity)
    form.set('lineMinimum', minimum)
    return form
  }

  it.each(['0', '1000000'])('accepts quantity at the contract boundary %s', (quantity) => {
    expect(buildSubscriptionCreate(lineForm(quantity), '')?.lines?.[0].quantity).toBe(Number(quantity))
  })

  it.each(['-1', '1.5', '1000001'])('rejects invalid line quantity %s', (quantity) => {
    expect(buildSubscriptionCreate(lineForm(quantity), '')).toBeUndefined()
  })

  it.each(['1', '1000000'])('accepts minimum seats at the contract boundary %s', (minimum) => {
    expect(buildSubscriptionCreate(lineForm('1', minimum), '')?.lines?.[0].minimumSeats).toBe(Number(minimum))
  })

  it.each(['0', '1.5', '1000001'])('rejects invalid minimum seats %s', (minimum) => {
    expect(buildSubscriptionCreate(lineForm('1', minimum), '')).toBeUndefined()
  })
})
