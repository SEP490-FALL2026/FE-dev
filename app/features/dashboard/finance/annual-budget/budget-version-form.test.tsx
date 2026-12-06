import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { renderBudget } from './budget-test-fixtures'
import { BudgetVersionForm } from './components/budget-version-form'

const vnd = (amount: string) => ({ amount, currency: 'VND' })
const initial = { base: vnd('1000'), reserve: vnd('100'), reserveReason: undefined }

describe('BudgetVersionForm validation', () => {
  beforeEach(async () => {
    await setAppLanguage('en', false)
  })

  const mount = (askBaseReason = true) => {
    const onSubmit = vi.fn()
    renderBudget(
      <BudgetVersionForm
        initial={initial}
        currency='VND'
        askBaseReason={askBaseReason}
        pending={false}
        onClose={() => undefined}
        onSubmit={onSubmit}
      />
    )
    return onSubmit
  }
  const save = () => fireEvent.click(screen.getAllByRole('button', { name: 'Save version' }).at(-1) as HTMLElement)

  it('has no quarterly split and saves one figure for the whole year', () => {
    const onSubmit = mount()
    expect(screen.queryByLabelText(/Quarter/)).toBeNull()
    save()
    expect(onSubmit).toHaveBeenCalledWith({ base: { amount: '1000' } })
  })

  it('groups the reserve amount while submitting its unformatted value', async () => {
    await setAppLanguage('vi', false)
    const onSubmit = vi.fn()
    renderBudget(
      <BudgetVersionForm
        initial={initial}
        currency='VND'
        pending={false}
        onClose={() => undefined}
        onSubmit={onSubmit}
      />
    )
    const input = screen.getByLabelText(/^Ngân sách dự phòng/)
    fireEvent.change(input, { target: { value: '10000000' } })
    expect(input).toHaveValue('10.000.000')
    fireEvent.click(screen.getAllByRole('button', { name: /Lưu/ }).at(-1) as HTMLElement)
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ reserve: { amount: '10000000' } }))
  })

  it('lets Finance clear an existing reserve and note without sending a percentage', () => {
    const onSubmit = vi.fn()
    renderBudget(
      <BudgetVersionForm
        initial={{ ...initial, reserveReason: 'Old note' }}
        currency='VND'
        askBaseReason
        pending={false}
        onClose={() => undefined}
        onSubmit={onSubmit}
      />
    )
    expect(screen.queryByRole('combobox', { name: /reserve/i })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/^Reserve amount/), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText(/Reserve note/), { target: { value: '' } })
    save()
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
      base: { amount: '1000' },
      reserve: { amount: '0' },
      reserveReason: null
    })
  })

  it('accepts a reserve in dong without a note in a new draft', () => {
    const onSubmit = mount(false)
    fireEvent.change(screen.getByLabelText(/^Reserve amount/), { target: { value: '75' } })
    save()
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ base: { amount: '1000' }, reserve: { amount: '75' } })
  })

  it('requires a reason when the base of an existing version changes', async () => {
    const onSubmit = mount()
    fireEvent.change(screen.getAllByLabelText(/^Base amount/)[0], { target: { value: '2000' } })
    save()
    expect(onSubmit).not.toHaveBeenCalled()
    // The dialog ignores a second submit in the same tick.
    await Promise.resolve()
    fireEvent.change(screen.getAllByLabelText(/Reason for changing the base/)[0], { target: { value: 'Raised' } })
    save()
    expect(onSubmit).toHaveBeenCalled()
  })

  it('blocks negative amounts and the excluded VND ceiling, then accepts zero', async () => {
    const onSubmit = mount(false)
    const base = screen.getByLabelText(/^Base amount/)
    fireEvent.change(base, { target: { value: '-1' } })
    save()
    expect(onSubmit).not.toHaveBeenCalled()
    await Promise.resolve()
    fireEvent.change(base, { target: { value: '1000000000001' } })
    save()
    expect(onSubmit).not.toHaveBeenCalled()
    await Promise.resolve()
    fireEvent.change(base, { target: { value: '1000000000000' } })
    save()
    expect(onSubmit).not.toHaveBeenCalled()
    await Promise.resolve()
    fireEvent.change(base, { target: { value: '0' } })
    save()
    expect(onSubmit).toHaveBeenCalledWith({ base: { amount: '0' }, reserve: { amount: '100' } })
  })

  it('keeps the original foreign currency amount populated and shows the shared VND suffix', () => {
    const onSubmit = vi.fn()
    renderBudget(
      <BudgetVersionForm
        initial={{ base: { amount: '2500' } }}
        currency='USD'
        askBaseReason={false}
        pending={false}
        onClose={() => undefined}
        onSubmit={onSubmit}
      />
    )
    const base = screen.getByLabelText(/^Base amount/) as HTMLInputElement
    expect(base.value).toBe('2,500')
    expect(screen.getByText('USD')).toBeVisible()
    expect(screen.getByText('VND')).toBeVisible()
    save()
    expect(onSubmit).toHaveBeenCalledWith({ base: { amount: '2500' } })
  })

  it('does not require a change reason when the original foreign currency amount is unchanged', () => {
    const onSubmit = vi.fn()
    renderBudget(
      <BudgetVersionForm
        initial={{ base: { amount: '2500' } }}
        currency='USD'
        askBaseReason
        pending={false}
        onClose={() => undefined}
        onSubmit={onSubmit}
      />
    )
    expect((screen.getByLabelText(/^Base amount/) as HTMLInputElement).value).toBe('2,500')
    save()
    expect(onSubmit).toHaveBeenCalledWith({ base: { amount: '2500' } })
  })
})
