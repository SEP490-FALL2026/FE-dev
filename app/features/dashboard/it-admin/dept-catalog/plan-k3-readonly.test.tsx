import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { CatalogPlanEditor } from './components/catalog-plan-editor'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
})

it('renders historical K3 plans as read-only and blocks PATCH submission', async () => {
  let patched = false
  server.use(
    http.get('*/api/v1/plans/plan-k3', () =>
      HttpResponse.json({
        success: true,
        data: {
          id: 'plan-k3',
          applicationId: 'app-1',
          name: 'Legacy SSO Plan',
          provisioningType: 'K3',
          controlLevel: 'FULL',
          dataLossOnRemoval: false,
          revocationNote: null,
          keyBinding: null,
          referencePrice: null,
          referenceCommitmentMonths: null,
          updatedAt: '2026-11-01T00:00:00.000Z'
        }
      })
    ),
    http.patch('*/api/v1/plans/plan-k3', () => {
      patched = true
      return HttpResponse.json({ success: true, data: {} })
    })
  )

  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <CatalogPlanEditor id='plan-k3' onClose={vi.fn()} />
    </QueryClientProvider>
  )

  expect(await screen.findByText(/Historical K3 plans are read-only/i)).toBeInTheDocument()
  const saveButton = screen.getByRole('button', { name: 'Save' })
  expect(saveButton).toBeDisabled()
  expect(screen.getByLabelText('Plan name')).toBeDisabled()

  fireEvent.click(saveButton)
  expect(patched).toBe(false)
})
