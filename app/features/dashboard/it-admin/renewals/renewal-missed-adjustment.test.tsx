import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { RenewalMissedAdjustment } from './components/renewal-missed-adjustment'

let months: string[] = []
const server = setupServer(
  http.get('*/api/v1/subscriptions/sub', () =>
    HttpResponse.json({ data: { lines: [{ id: 'line', plan: { id: 'plan', name: 'Team' } }] } })
  ),
  http.get('*/api/v1/subscriptions/sub/renewals/missed-adjustment-kpi', ({ request }) => {
    const params = new URL(request.url).searchParams
    months = params.getAll('months[]').length ? params.getAll('months[]') : params.getAll('months')
    return HttpResponse.json({
      data: {
        kpi: {
          subscriptionId: 'sub',
          totalSeatMonths: 3,
          totalAmount: { amount: '300000', currency: 'VND' },
          linesById: {}
        }
      }
    })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  months = []
  await setAppLanguage('en', false)
})
it('loads KPI-4 for selected month starts and keeps invalid empty ranges from being sent', async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RenewalMissedAdjustment subscriptionId='sub' />
    </QueryClientProvider>
  )
  expect(screen.getByRole('button', { name: 'Load report' })).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Month'), { target: { value: '2026-11' } })
  fireEvent.click(screen.getByRole('button', { name: 'Load report' }))
  await waitFor(() => expect(months).toEqual(['2026-11-01']))
  expect(await screen.findByText('3')).toBeInTheDocument()
})
