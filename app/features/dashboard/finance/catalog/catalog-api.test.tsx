import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosHeaders } from 'axios'
import { MemoryRouter, useSearchParams } from 'react-router'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { apiClient } from '~/shared/api/axios-client'
import { i18n, setAppLanguage } from '~/shared/i18n/i18n'
import { financeSettings } from '~/shared/i18n/locales/en/finance-settings'
import { finance } from '~/shared/i18n/locales/en/finance'
import { FinanceScreen } from '../finance-screen'

const previousAdapter = apiClient.defaults.adapter
const requests: { url?: string; method?: string; params?: Record<string, unknown> }[] = []
const subscriptionId = '3f6c2a1e-7b4d-4c8e-9a21-000000000101'
beforeEach(async () => {
  requests.length = 0
  i18n.addResourceBundle('en', 'financeSettings', financeSettings)
  i18n.addResourceBundle('en', 'finance', finance)
  await setAppLanguage('en', false)
  apiClient.defaults.adapter = async (config) => {
    requests.push({ url: config.url, method: config.method, params: config.params })
    if (config.url?.endsWith(`/subscriptions/${subscriptionId}`)) {
      return {
        config,
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        data: {
          success: true,
          data: { id: subscriptionId, planName: 'Business Plan', status: 'DRAFT', missing: [], lines: [] }
        }
      }
    }
    if (config.url?.endsWith('/terms') || config.url?.endsWith('/plans/plan')) {
      return {
        config,
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        data: {
          success: true,
          data: config.url.endsWith('/terms') ? { terms: null, warnings: [] } : { id: 'plan', provisioningType: 'K2' }
        }
      }
    }
    const items = config.url?.endsWith('/applications')
      ? [{ id: 'app', name: 'Business App', kind: 'SAAS', status: 'APPROVED', vendor: { name: 'Vendor' } }]
      : config.url?.endsWith('/plans')
        ? [
            {
              id: 'plan',
              name: 'Business Plan',
              applicationId: 'app',
              applicationName: 'Business App',
              provisioningType: 'K2',
              pricingModel: 'PER_SEAT'
            }
          ]
        : [
            {
              id: subscriptionId,
              planName: 'Business Plan',
              status: 'DRAFT',
              purchasedQuantity: null,
              unitPrice: null,
              monthlyUnitPrice: null,
              missing: [],
              workspace: null,
              lineCount: 1,
              billingCycle: null,
              missingFinancialData: true
            }
          ]
    return {
      config,
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      data: {
        success: true,
        data: { items, pagination: { page: config.params?.page ?? 1, pageSize: 10, totalItems: 11, totalPages: 2 } }
      }
    }
  }
})
afterEach(() => {
  apiClient.defaults.adapter = previousAdapter
})

function CatalogRoute() {
  const [params] = useSearchParams()
  return (
    <>
      <output data-testid='catalog-query'>{params.toString()}</output>
      <FinanceScreen tab='saas-cost' itemId={params.get('id') ?? undefined} onSelectTab={() => undefined} />
    </>
  )
}

it('reads plans and subscriptions for the chosen application without inventing missing prices', async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/dashboard/finance?tab=saas-cost&catalogView=applications']}>
        <CatalogRoute />
      </MemoryRouter>
    </QueryClientProvider>
  )
  expect(screen.getByPlaceholderText(financeSettings.searchApplicationsPlaceholder)).toBeInTheDocument()
  fireEvent.click((await screen.findAllByRole('button', { name: finance.open }))[0])
  // The detail replaces the list as its own screen; its outer region comes first.
  const detail = screen.getAllByRole('region')[0]
  fireEvent.click(screen.getByRole('combobox', { name: financeSettings.provisioningType }))
  expect(screen.queryByRole('option', { name: /K3/ })).not.toBeInTheDocument()
  fireEvent.keyDown(screen.getByRole('combobox', { name: financeSettings.provisioningType }), { key: 'Escape' })
  expect(screen.queryByPlaceholderText(financeSettings.searchApplicationsPlaceholder)).not.toBeInTheDocument()
  await waitFor(() =>
    expect(requests.some((request) => request.url?.endsWith('/plans') && request.params?.applicationId === 'app')).toBe(
      true
    )
  )
  expect((await within(detail).findAllByText(financeSettings.noPrice)).length).toBeGreaterThan(0)
  fireEvent.click(within(detail).getAllByRole('button', { name: finance.open })[0])
  fireEvent.click(await screen.findByRole('button', { name: financeSettings.catalogDetail.viewSubscriptions }))
  await waitFor(() =>
    expect(
      requests.some(
        (request) =>
          request.url?.endsWith('/subscriptions') &&
          request.params?.applicationId === 'app' &&
          request.params.planId === 'plan'
      )
    ).toBe(true)
  )
  const subscriptions = screen.getByRole('region', { name: financeSettings.subscriptions })
  fireEvent.click((await within(subscriptions).findAllByRole('button', { name: finance.open }))[0])
  expect(await screen.findByRole('heading', { level: 1, name: /Business Plan/ })).toBeVisible()
  expect(screen.getByTestId('catalog-query')).toHaveTextContent(`id=subscription%3A${subscriptionId}`)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { level: 1, name: 'Business App' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /Back to application/ }))
  expect(screen.getByTestId('catalog-query')).toHaveTextContent('tab=saas-cost&catalogView=applications')
  expect(screen.getByTestId('catalog-query')).not.toHaveTextContent('id=')
  expect(screen.getByRole('heading', { level: 1, name: 'Business App' })).toBeVisible()
  expect(screen.getByText(/Filtered by plan/)).toBeVisible()
  expect(requests.every((request) => request.method === 'get')).toBe(true)
})
