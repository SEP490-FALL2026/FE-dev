import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ApprovalScreen } from './approval-screen'
import { approvalNavItems, isValidApprovalTab } from './approvals-nav'

const server = setupServer(
  http.get('*/api/v1/policies', () =>
    HttpResponse.json({
      success: true,
      message: 'POLICY.LISTED',
      messageText: null,
      data: { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 1 } }
    })
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())

it('makes the published policy library reachable from the Spending Approver menu and direct links', async () => {
  await setAppLanguage('en', false)
  expect(isValidApprovalTab('policies')).toBe(true)
  expect(approvalNavItems.some((item) => item.key === 'policies')).toBe(false)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ApprovalScreen tab='policies' displayName='Approver' formatCurrency={String} onSelectTab={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  expect(await screen.findByText('No published policies')).toBeVisible()
  client.clear()
})
