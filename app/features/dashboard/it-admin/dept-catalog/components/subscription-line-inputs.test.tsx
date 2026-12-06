import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { SubscriptionLineInputs } from './subscription-line-inputs'

beforeEach(() => setAppLanguage('en', false))

it('validates seat bounds on the create form before a request can be submitted', () => {
  render(<SubscriptionLineInputs plans={[]} multiple />)
  const quantity = screen.getByRole('spinbutton', { name: 'Seats' }) as HTMLInputElement
  const minimum = screen.getByRole('spinbutton', { name: 'Minimum seats' }) as HTMLInputElement
  for (const input of [quantity, minimum]) {
    fireEvent.change(input, { target: { value: '1000000' } })
    expect(input.checkValidity()).toBe(true)
    fireEvent.change(input, { target: { value: '1000001' } })
    expect(input.validity.rangeOverflow).toBe(true)
  }
})

it('applies the same minimum seat bound when adding a line', () => {
  render(<SubscriptionLineInputs plans={[]} />)
  const minimum = screen.getByRole('spinbutton', { name: 'Minimum seats' }) as HTMLInputElement
  fireEvent.change(minimum, { target: { value: '1000001' } })
  expect(minimum.validity.rangeOverflow).toBe(true)
})
