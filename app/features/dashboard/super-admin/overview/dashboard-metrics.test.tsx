import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { SuperAdminOverviewView } from './views/super-admin-overview-view'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

it('does not render the removed operational status section and refreshes checklist and watch sources', async () => {
  await setAppLanguage('en', false)
  let checklistReads = 0
  let watchReads = 0
  server.use(
    http.get('*/api/v1/onboarding-checklist', () => {
      checklistReads++
      return HttpResponse.json({ success: true, data: { steps: [] } })
    }),
    http.get('*/api/v1/super-admin-watch', () => {
      watchReads++
      return HttpResponse.json({
        success: true,
        data: { status: 'HEALTHY', reasons: {}, warnings: {}, holder: null }
      })
    })
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SuperAdminOverviewView onSelectTab={vi.fn()} />
    </QueryClientProvider>
  )
  await waitFor(() => expect(checklistReads).toBe(1))
  expect(watchReads).toBe(1)
  expect(screen.queryByRole('region', { name: 'Operational status' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Refresh data' }))
  await waitFor(() => expect(checklistReads).toBe(2))
  await waitFor(() => expect(watchReads).toBe(2))
})
