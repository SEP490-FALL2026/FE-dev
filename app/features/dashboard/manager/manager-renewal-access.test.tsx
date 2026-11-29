import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter, useSearchParams } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { managerProfile } from '../../../../test/fixtures/manager-api'
import { ManagerScreen } from './manager-screen'
import { managerNavItems } from './manager-nav'

const renewalRead = vi.fn()
const server = setupServer(
  http.get('*/api/v1/me', () => HttpResponse.json({ success: true, data: managerProfile })),
  http.get('*/api/v1/me/departure-notice', () => HttpResponse.json({ success: true, data: null })),
  http.get('*/api/v1/me/department-transfer', () => HttpResponse.json({ success: true, data: null })),
  http.get('*/api/v1/subscription-renewals', () => {
    renewalRead()
    return new HttpResponse(null, { status: 403 })
  })
)

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  renewalRead.mockClear()
  await setAppLanguage('en', false)
})

function Destination() {
  const [params] = useSearchParams()
  return params.get('tab') === 'subscription-renewals' ? (
    <ManagerScreen tab='subscription-renewals' onSelectTab={vi.fn()} />
  ) : (
    <output>{params.get('tab')}</output>
  )
}

it('removes the forbidden subscription-renewal menu for Manager', () => {
  expect(managerNavItems.some((item) => item.key === 'subscription-renewals')).toBe(false)
})

it('redirects an old renewal bookmark without calling the forbidden API', async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/dashboard/manager?tab=subscription-renewals']}>
        <Destination />
      </MemoryRouter>
    </QueryClientProvider>
  )
  expect(await screen.findByText('team-software')).toBeVisible()
  expect(renewalRead).not.toHaveBeenCalled()
})
