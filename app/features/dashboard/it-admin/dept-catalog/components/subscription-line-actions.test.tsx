import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { catalogLine, catalogSubscription } from '../../../../../../test/it-catalog-fixtures'
import { SubscriptionLines } from './subscription-lines'

function mount(canEdit = true) {
  setAppLanguage('en', false)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <SubscriptionLines subscription={{ ...catalogSubscription, lines: [catalogLine] }} canEdit={canEdit} />
    </QueryClientProvider>
  )
}

it('opens line actions from a standalone disclosure button and closes on Escape', () => {
  mount()
  const trigger = screen.getByRole('button', { name: 'Detailed actions' })
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(trigger)
  const popup = screen.getByRole('dialog', { name: 'Detailed actions' })
  expect(within(popup).getByRole('button', { name: 'Edit line price' })).toBeEnabled()
  expect(within(popup).getByRole('button', { name: 'Record vendor seats' })).toBeEnabled()
  expect(within(popup).getByRole('button', { name: 'Reduce seats' })).toBeEnabled()
  expect(within(popup).getByRole('link')).toHaveAttribute(
    'href',
    '/dashboard/it-admin?tab=purchase-invoices&view=new&subscriptionId=11111111-1111-4111-8111-111111111111&subscriptionLineIds=line-standard'
  )
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog', { name: 'Detailed actions' })).not.toBeInTheDocument()
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
  expect(trigger).toHaveFocus()
})

it('closes the action popup before opening the selected line price form', async () => {
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'Detailed actions' }))
  const editPrice = screen.getByRole('button', { name: 'Edit line price' })
  editPrice.focus()
  fireEvent.click(editPrice)
  expect(screen.queryByRole('dialog', { name: 'Detailed actions' })).not.toBeInTheDocument()
  const form = await screen.findByRole('dialog', { name: 'Edit line price' })
  expect(within(form).getByLabelText('Monthly unit price (VND)')).toHaveValue('500,000')
  fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Detailed actions' })).toHaveFocus())
})

it('keeps restricted line actions disabled in the dropdown', () => {
  mount(false)
  fireEvent.click(screen.getByRole('button', { name: 'Detailed actions' }))
  const popup = screen.getByRole('dialog', { name: 'Detailed actions' })
  expect(within(popup).getByRole('button', { name: 'Edit line price' })).toBeDisabled()
  expect(within(popup).getByRole('button', { name: 'Record vendor seats' })).toBeDisabled()
  expect(within(popup).getByRole('button', { name: 'Reduce seats' })).toBeDisabled()
})
