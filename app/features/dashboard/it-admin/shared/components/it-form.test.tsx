import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ItField } from './it-form'

it('marks only required controls in the field label', () => {
  const labels = { required: 'Required field', optional: 'Optional field', customRequired: 'Custom select' }
  function CustomControl({ required }: { required?: boolean }) {
    return <button type='button' aria-required={required} />
  }
  render(
    <>
      <ItField label={labels.required}>
        <input required />
      </ItField>
      <ItField label={labels.optional}>
        <input />
      </ItField>
      <ItField label={labels.customRequired}>
        <CustomControl required />
      </ItField>
    </>
  )
  expect(screen.getByText('Required field')).toHaveTextContent('*')
  expect(screen.getByText('Optional field')).not.toHaveTextContent('*')
  expect(screen.getByText('Custom select')).toHaveTextContent('*')
})
