import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { catalogPage, catalogPlan, catalogWorkspace } from '../../../../../test/it-catalog-fixtures'
import { ItDeptCatalogView } from './views/it-dept-catalog-view'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())

it('opens the full workspace page from a K2 plan without application or plan filters', async () => {
  setAppLanguage('en', false)
  server.use(
    http.get('*/api/v1/applications', () =>
      HttpResponse.json(
        catalogPage([
          {
            id: 'application-team',
            name: 'Team App',
            kind: 'SAAS',
            status: 'APPROVED',
            logoUrl: null,
            responsibleItAdmin: null,
            vendor: catalogWorkspace.vendor
          }
        ])
      )
    ),
    http.get('*/api/v1/plans', () => HttpResponse.json(catalogPage([catalogPlan]))),
    http.get('*/api/v1/plans/plan-standard', () => HttpResponse.json({ data: catalogPlan }))
  )
  const onSelectTab = vi.fn()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <ItDeptCatalogView onSelectTab={onSelectTab} />
      </QueryClientProvider>
    </MemoryRouter>
  )
  fireEvent.click(await screen.findByText('Set up'))
  fireEvent.click(await screen.findByRole('button', { name: 'Set up Standard' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Go to workspaces' }))
  await waitFor(() => expect(onSelectTab).toHaveBeenCalledWith('workspaces'))
})
