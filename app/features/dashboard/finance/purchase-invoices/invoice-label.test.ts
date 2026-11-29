import { expect, it } from 'vitest'
import { invoiceSpend } from './invoice-label'

it('books invoice spend without losing cents or digits above the safe integer range', () => {
  expect(invoiceSpend({ amount: '9007199254740993.25', currency: 'USD' }, { amount: '0.75' })).toEqual({
    amount: '9007199254740994.00',
    currency: 'USD'
  })
  expect(invoiceSpend({ amount: '0.1', currency: 'USD' }, { amount: '0.2' })).toEqual({
    amount: '0.3',
    currency: 'USD'
  })
})
