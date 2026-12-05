import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { useFormValidation } from '~/shared/hooks/use-form-validation'
import type { FormIssue } from '~/shared/lib/form-validation'
import { FormValidationProvider, ValidationField } from './form-validation'

beforeEach(async () => {
  await setAppLanguage('en', false)
})
const labels = { purpose: 'Purpose', website: 'Website', months: 'Months', send: 'Send' }

function Form({ issues, submit }: { issues?: FormIssue[]; submit: () => void }) {
  const validation = useFormValidation(issues)
  return (
    <FormValidationProvider value={validation}>
      <form
        noValidate
        onChangeCapture={validation.onChangeCapture}
        onSubmit={(event) => {
          event.preventDefault()
          if (validation.validate(event.currentTarget)) submit()
        }}
      >
        <ValidationField label={labels.purpose}>
          <textarea required name='purpose' maxLength={20} />
        </ValidationField>
        <ValidationField label={labels.website}>
          <input name='homepageUrl' type='url' defaultValue='https://example.com' />
        </ValidationField>
        <ValidationField label={labels.months}>
          <input name='termMonths' type='number' min={1} max={12} step={1} defaultValue={1} />
        </ValidationField>
        <button>{labels.send}</button>
      </form>
    </FormValidationProvider>
  )
}

it('blocks whitespace-only text, focuses the field, and updates an existing error when the app language changes', async () => {
  const submit = vi.fn()
  render(<Form submit={submit} />)
  fireEvent.change(screen.getByLabelText('Purpose'), { target: { value: '   ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  expect(submit).not.toHaveBeenCalled()
  const field = screen.getByRole('textbox', { name: /Purpose/ })
  expect(field).toHaveFocus()
  expect(field).toHaveAttribute('aria-invalid', 'true')
  expect(field).toHaveAccessibleDescription('Enter text other than spaces.')
  await setAppLanguage('vi', false)
  expect(field).toHaveAccessibleDescription('Vui lòng nhập nội dung, không chỉ nhập dấu cách.')
  fireEvent.change(field, { target: { value: 'Build reports' } })
  expect(field).not.toHaveAttribute('aria-invalid')
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  expect(submit).toHaveBeenCalledOnce()
})

it.each([
  ['Website', 'example', 'Enter a full website address, such as https://example.com.'],
  ['Months', '0', 'Enter a value of at least 1.'],
  ['Months', '13', 'Enter a value no greater than 12.'],
  ['Months', '1.5', 'Enter a whole number.']
])('explains invalid %s input using the field constraints', (label, value, message) => {
  const submit = vi.fn()
  render(<Form submit={submit} />)
  fireEvent.change(screen.getByLabelText('Purpose'), { target: { value: 'Work reports' } })
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  expect(screen.getByText(message)).toBeVisible()
  expect(submit).not.toHaveBeenCalled()
})

it('explains server length errors and clears only the edited field without losing input', () => {
  const submit = vi.fn()
  const view = render(<Form submit={submit} />)
  fireEvent.change(screen.getByLabelText('Purpose'), { target: { value: 'Work reports' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  view.rerender(
    <Form
      submit={submit}
      issues={[
        { path: 'purpose', code: 'too_big' },
        { path: 'homepageUrl', code: 'invalid_format' }
      ]}
    />
  )
  const purpose = screen.getByRole('textbox', { name: /Purpose/ })
  expect(purpose).toHaveAccessibleDescription('Enter no more than 20 characters.')
  expect(purpose).toHaveValue('Work reports')
  fireEvent.change(purpose, { target: { value: 'Reports' } })
  expect(purpose).not.toHaveAttribute('aria-invalid')
  expect(screen.getByRole('textbox', { name: /Website/ })).toHaveAttribute('aria-invalid', 'true')
})
