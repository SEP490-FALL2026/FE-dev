import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describe, expect, it } from 'vitest'
import { SearchableSelect } from './searchable-select'

function Field() {
  const { t } = useTranslation('employee')
  const [value, setValue] = useState('')
  return (
    <form>
      <label>
        {t('catalog.application')}
        <SearchableSelect
          name='software'
          value={value}
          onChange={setValue}
          placeholder={t('ui.placeholders.departmentApplication')}
          options={[
            { value: 'first', label: 'First app' },
            { value: 'second', label: 'Second app' },
            { value: 'disabled', label: 'Unavailable app', disabled: true }
          ]}
        />
      </label>
    </form>
  )
}

describe('SearchableSelect in a labelled field', () => {
  it('closes after selecting with a pointer without the label reopening it', () => {
    render(<Field />)
    const input = screen.getByRole('combobox')
    act(() => input.focus())
    fireEvent.pointerDown(screen.getByRole('option', { name: 'Second app' }))
    fireEvent.click(screen.getByRole('option', { name: 'Second app' }))
    expect(input).toHaveValue('Second app')
    expect(input).toHaveAttribute('aria-expanded', 'false')
    expect(input).toHaveFocus()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(new FormData(input.closest('form')!).get('software')).toBe('second')
  })

  it('keeps keyboard search, selection and reopening available', () => {
    render(<Field />)
    const input = screen.getByRole('combobox')
    act(() => input.focus())
    fireEvent.change(input, { target: { value: 'Second' } })
    expect(screen.queryByRole('option', { name: 'First app' })).not.toBeInTheDocument()
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(input).toHaveValue('Second app')
    expect(input).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(input)
    expect(screen.getByRole('option', { name: 'Second app' })).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(input).toHaveAttribute('aria-expanded', 'false')
  })

  it('does not select a disabled option', () => {
    render(<Field />)
    const input = screen.getByRole('combobox')
    act(() => input.focus())
    fireEvent.click(screen.getByRole('option', { name: 'Unavailable app' }))
    expect(screen.getByRole('option', { name: 'Unavailable app' })).toHaveAttribute('aria-selected', 'false')
    expect(input).toHaveAttribute('aria-expanded', 'true')
  })
})
