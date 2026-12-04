import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { requestId, softwareIssue } from '../../../../../test/fixtures/employee-api'
import { EmployeeIssueDetail } from './views/employee-issue-detail'

const server = setupServer(
  http.get('*/api/v1/saas-issues/:id/evidence-files', () =>
    HttpResponse.json({
      success: true,
      data: { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 1 } }
    })
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => setAppLanguage('en', false))

it('keeps a new issue visible while no IT Admin is assigned', async () => {
  server.use(
    http.get('*/api/v1/saas-issues/:id', () =>
      HttpResponse.json({
        success: true,
        data: { ...softwareIssue, state: 'NEW', assignedItAdmin: null }
      })
    )
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EmployeeIssueDetail id={requestId} onBack={vi.fn()} />
    </QueryClientProvider>
  )
  expect(await screen.findByText('Waiting for Super Admin to assign an IT Admin in charge.')).toBeVisible()
  expect(screen.getByText(softwareIssue.description)).toBeVisible()
})

it('does not present a resolved issue with a null assignee as waiting for IT', async () => {
  server.use(
    http.get('*/api/v1/saas-issues/:id', () =>
      HttpResponse.json({
        success: true,
        data: { ...softwareIssue, state: 'RESOLVED', assignedItAdmin: null, resolution: 'Access restored' }
      })
    )
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EmployeeIssueDetail id={requestId} onBack={vi.fn()} />
    </QueryClientProvider>
  )
  expect(await screen.findByText('Access restored')).toBeVisible()
  expect(screen.queryByText('Waiting for Super Admin to assign an IT Admin in charge.')).not.toBeInTheDocument()
})
