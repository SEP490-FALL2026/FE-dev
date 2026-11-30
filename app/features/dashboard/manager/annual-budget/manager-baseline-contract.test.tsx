import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { employeeId, planId, requestId } from '../../../../../test/fixtures/employee-api'
import { managerReadHandlers } from '../../../../../test/fixtures/manager-integration'
import { useBudgetContext } from './hooks/use-budget-context'
import { ManagerBudgetContext } from './components/manager-budget-context'

const baselineRead = vi.fn()
const server = setupServer(
  http.get('*/api/v1/departments/:id', () =>
    HttpResponse.json({
      success: true,
      data: {
        id: employeeId,
        name: 'Engineering',
        costCenter: { id: employeeId, code: 'ENG', name: 'Engineering' }
      }
    })
  ),
  http.get('*/api/v1/budget-cycles/:year/baseline', ({ request }) => {
    baselineRead(new URL(request.url).searchParams.get('departmentId'))
    return HttpResponse.json({
      success: true,
      data: {
        departments: [
          {
            departmentId: employeeId,
            departmentName: 'Engineering',
            softwareTotal: 52,
            software: [
              {
                subscriptionId: requestId,
                planId,
                application: 'Claude Team',
                plan: 'Standard',
                seatsAssigned: 3,
                estimatedAnnualCost: { amount: '300', currency: 'VND' }
              },
              {
                subscriptionId: requestId,
                planId: employeeId,
                application: 'Claude Team',
                plan: 'Premium',
                seatsAssigned: 2,
                estimatedAnnualCost: { amount: '500', currency: 'VND' }
              }
            ]
          }
        ]
      }
    })
  }),
  ...managerReadHandlers
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
beforeEach(async () => {
  baselineRead.mockClear()
  await setAppLanguage('en', false)
})

function Context() {
  const context = useBudgetContext(2027)
  return <ManagerBudgetContext year={2027} context={context} />
}

it('keeps two plans of one subscription distinct, reports truncation and scopes the baseline request', async () => {
  const consoleError = vi.spyOn(console, 'error')
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <Context />
      </MemoryRouter>
    </QueryClientProvider>
  )
  expect(await screen.findByText('Claude Team · Standard')).toBeInTheDocument()
  expect(screen.getByText('Claude Team · Premium')).toBeInTheDocument()
  expect(screen.getByText('Showing 2 / 52 subscription and plan rows')).toBeInTheDocument()
  await waitFor(() => expect(baselineRead).toHaveBeenCalledWith(employeeId))
  expect(consoleError.mock.calls.some((args) => args.some((arg) => String(arg).includes('same key')))).toBe(false)
})
