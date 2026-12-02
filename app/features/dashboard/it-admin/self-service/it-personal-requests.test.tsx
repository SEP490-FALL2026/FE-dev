import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItPersonalSoftwareRequestView } from './views/it-personal-software-request-view'
import { ItPersonalRequestsView } from './views/it-personal-requests-view'
import { employeeProfile } from '../../../../../test/fixtures/employee-api'

let unplaced = false
const server = setupServer(
  http.get('*/api/v1/me', () =>
    HttpResponse.json({
      data: { ...employeeProfile, roles: ['IT_ADMIN'], employee: { ...employeeProfile.employee, unplaced } }
    })
  ),
  http.get('*/api/v1/me/access-requests', () =>
    HttpResponse.json({ data: { items: [], pagination: { totalItems: 0, totalPages: 0 } } })
  ),
  http.get('*/api/v1/requestable-applications', () =>
    HttpResponse.json({ data: { items: [], pagination: { totalItems: 0, totalPages: 0 } } })
  ),
  http.get('*/api/v1/group-request-candidates', () =>
    HttpResponse.json({ data: { items: [], pagination: { totalItems: 0, totalPages: 0 } } })
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  unplaced = false
  await setAppLanguage('en', false)
})
function mount(tab: string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/?tab=${tab}`]}>
        {tab === 'personal-requests' ? (
          <ItPersonalRequestsView onSelectTab={() => {}} />
        ) : (
          <ItPersonalSoftwareRequestView onSelectTab={() => {}} />
        )}
      </MemoryRouter>
    </QueryClientProvider>
  )
}
it('offers IT personal ticket submission using common self-service APIs', async () => {
  mount('personal-software-request')
  expect(await screen.findByRole('button', { name: 'Add a plan' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Send ticket' })).toBeDisabled()
  expect(screen.queryByRole('button', { name: /approve|spending decision/i })).not.toBeInTheDocument()
})
it('shows the personal request list through the IT tab', async () => {
  mount('personal-requests')
  expect(await screen.findByRole('heading', { name: 'My requests' })).toBeInTheDocument()
})
it('blocks new personal requests for an unplaced IT employee', async () => {
  unplaced = true
  mount('personal-software-request')
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/department|placement/i))
  expect(screen.queryByRole('button', { name: 'Send ticket' })).not.toBeInTheDocument()
})
it('keeps internal and group requests separate from paid tickets', async () => {
  mount('personal-software-request')
  fireEvent.click(await screen.findByRole('button', { name: 'One plan or internal software' }))
  expect(screen.queryByRole('button', { name: 'Send ticket' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'For a group' }))
  expect(await screen.findByLabelText('Beneficiaries')).toBeInTheDocument()
})
