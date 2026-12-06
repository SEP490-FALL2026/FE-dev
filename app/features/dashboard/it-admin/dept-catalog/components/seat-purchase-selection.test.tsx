import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { catalogLine, catalogPage, catalogSubscription } from '../../../../../../test/it-catalog-fixtures'
import { SeatPurchaseDialog } from './seat-purchase-dialog'

const server = setupServer()
function pendingPerson(index: number) {
  return {
    requestId: `request-${index}`,
    beneficiary: {
      employeeId: `person-${index}`,
      fullName: `Person ${index}`,
      workEmail: `person${index}@example.test`
    },
    execution: { taskId: `task-${index}`, status: 'IN_PROGRESS' }
  }
}
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => {
  setAppLanguage('en', false)
  server.use(
    http.get('*/api/v1/me', () => HttpResponse.json({ data: { roles: ['IT_ADMIN'], employee: { id: 'actor' } } })),
    http.get('*/api/v1/grant-queue', () => HttpResponse.json(catalogPage([pendingPerson(1), pendingPerson(2)]))),
    http.get('*/api/v1/provisioning-tasks/:id', ({ params }) =>
      HttpResponse.json({
        data: {
          task: {
            id: params.id,
            kind: 'GRANT',
            status: 'IN_PROGRESS',
            awaitingItAdmin: false,
            actingItAdmins: [{ id: 'actor' }]
          }
        }
      })
    )
  )
})
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <SeatPurchaseDialog subscription={catalogSubscription} lineId={catalogLine.id} onClose={vi.fn()} />
    </QueryClientProvider>
  )
}
function chooseMode(label: string) {
  fireEvent.click(screen.getByRole('combobox', { name: 'Purchase type' }))
  fireEvent.click(screen.getByRole('option', { name: label }))
}

it('shows the seat quantity from all selected people for a standard purchase', async () => {
  mount()
  fireEvent.click(await screen.findByRole('checkbox', { name: /Person 1/ }))
  fireEvent.click(screen.getByRole('checkbox', { name: /Person 2/ }))
  expect(screen.getByText('Seats to purchase: 2')).toBeInTheDocument()
})

it.each(['Vendor seat tier', 'Change seat type'])('allows exactly one person for %s', async (mode) => {
  mount()
  await screen.findByRole('checkbox', { name: /Person 1/ })
  chooseMode(mode)
  const first = screen.getByRole('radio', { name: /Person 1/ })
  const second = screen.getByRole('radio', { name: /Person 2/ })
  fireEvent.click(first)
  fireEvent.click(second)
  expect(first).not.toBeChecked()
  expect(second).toBeChecked()
  expect(screen.queryByRole('checkbox', { name: /Person/ })).not.toBeInTheDocument()
})

it.each(['Vendor seat tier', 'Change seat type'])(
  'requires a deliberate new selection when multiple people were selected before %s',
  async (mode) => {
    mount()
    fireEvent.click(await screen.findByRole('checkbox', { name: /Person 1/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Person 2/ }))
    chooseMode(mode)
    expect(screen.getAllByRole('radio').every((input) => !(input as HTMLInputElement).checked)).toBe(true)
    expect(screen.getByText('This purchase type allows one person. Select the person again.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  }
)

it('keeps a single deliberate selection when switching purchase types', async () => {
  mount()
  fireEvent.click(await screen.findByRole('checkbox', { name: /Person 2/ }))
  chooseMode('Vendor seat tier')
  expect(screen.getByRole('radio', { name: /Person 2/ })).toBeChecked()
  chooseMode('Change seat type')
  expect(screen.getByRole('radio', { name: /Person 2/ })).toBeChecked()
  chooseMode('Standard purchase')
  expect(screen.getByRole('checkbox', { name: /Person 2/ })).toBeChecked()
})

it('limits standard selection to 50 people across pages without preventing deselection', async () => {
  server.use(
    http.get('*/api/v1/grant-queue', () =>
      HttpResponse.json(
        catalogPage(
          Array.from({ length: 51 }, (_, index) => pendingPerson(index + 1)),
          1,
          51,
          100
        )
      )
    )
  )
  mount()
  await screen.findByRole('checkbox', { name: /Person 1 / })
  for (let page = 0; page < 3; page++) {
    for (const input of screen.getAllByRole('checkbox')) {
      if (!(input as HTMLInputElement).disabled && screen.queryByText('Seats to purchase: 50') === null)
        fireEvent.click(input)
    }
    if (page < 2) fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  }
  expect(screen.getByText('Seats to purchase: 50')).toBeInTheDocument()
  const last = screen.getByRole('checkbox', { name: /Person 51/ })
  expect(last).toBeDisabled()
  const selected = screen.getByRole('checkbox', { name: /Person 50/ })
  expect(selected).toBeEnabled()
  fireEvent.click(selected)
  await waitFor(() => expect(last).toBeEnabled())
})
