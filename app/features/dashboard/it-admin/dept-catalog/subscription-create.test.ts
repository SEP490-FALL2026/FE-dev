import { describe, expect, it } from 'vitest'
import { buildSubscriptionCreate } from './subscription-create'

function createForm(amount: string) {
  const form = new FormData()
  form.set('kind', 'TERM')
  form.set('amount', amount)
  return form
}

describe('buildSubscriptionCreate money validation', () => {
  it('rejects zero and amounts above the inclusive VND limit', () => {
    expect(buildSubscriptionCreate(createForm('0'), 'plan-1')).toBeUndefined()
    expect(buildSubscriptionCreate(createForm('1000000000001'), 'plan-1')).toBeUndefined()
  })

  it('accepts the maximum and submits it as VND', () => {
    expect(buildSubscriptionCreate(createForm('1000000000000'), 'plan-1')).toMatchObject({
      planId: 'plan-1',
      monthlyUnitPrice: { amount: '1000000000000', currency: 'VND' }
    })
  })
})
