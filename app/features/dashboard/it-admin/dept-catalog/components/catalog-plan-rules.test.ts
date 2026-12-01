import { expect, it } from 'vitest'
import { readPlanRules } from './catalog-plan-rules'

it('includes a reference price for a paid plan and omits it for an internal plan', () => {
  const form = new FormData()
  form.set('controlLevel', 'FULL')
  form.set('referencePrice', '250000')
  expect(readPlanRules(form, 'K2')).toMatchObject({ referencePrice: { amount: '250000', currency: 'VND' } })
  expect(readPlanRules(form, 'K5')).not.toHaveProperty('referencePrice')
})

it('includes keyBinding only for K4 and omits referencePrice and hasAdminConsole for DEVICE_BUNDLED', () => {
  const form = new FormData()
  form.set('controlLevel', 'FULL')
  form.set('keyBinding', 'DEVICE_BUNDLED')
  form.set('referencePrice', '500000')
  form.set('hasAdminConsole', 'on')
  const bundled = readPlanRules(form, 'K4')
  expect(bundled).toMatchObject({ keyBinding: 'DEVICE_BUNDLED' })
  expect(bundled).not.toHaveProperty('referencePrice')
  expect(bundled).not.toHaveProperty('hasAdminConsole')
  expect(readPlanRules(form, 'K2')).not.toHaveProperty('keyBinding')
})

it('includes referenceCommitmentMonths only for K1 and K2 plans', () => {
  const form = new FormData()
  form.set('controlLevel', 'FULL')
  form.set('referenceCommitmentMonths', '12')
  expect(readPlanRules(form, 'K1')).toMatchObject({ referenceCommitmentMonths: 12 })
  expect(readPlanRules(form, 'K2')).toMatchObject({ referenceCommitmentMonths: 12 })
  expect(readPlanRules(form, 'K4')).not.toHaveProperty('referenceCommitmentMonths')
  expect(readPlanRules(form, 'K5')).not.toHaveProperty('referenceCommitmentMonths')
})
