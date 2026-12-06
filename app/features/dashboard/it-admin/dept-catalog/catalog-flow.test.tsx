import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useNavigate, useSearchParams } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import type { StockReviewListResponseDtoDataItemsItem } from '~/shared/api/generated/model/stock-reviews'
import type { StockIdleTaskListResponseDtoDataItemsItem } from '~/shared/api/generated/model/stock-idle-tasks'
import {
  catalogLine,
  catalogPage,
  catalogPlan,
  catalogSubscription,
  catalogSubscriptionId,
  catalogWorkspace
} from '../../../../../test/it-catalog-fixtures'
import { ItWorkspacesView } from './views/it-workspaces-view'
import { SubscriptionDetail } from './components/subscription-detail'
import { CatalogPlanSetup } from './components/catalog-plan-setup'
import { ItAdminScreen } from '../it-admin-screen'
import { useItAdminTabs } from '../shared/hooks/use-it-admin-tabs'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
beforeEach(() => {
  setAppLanguage('en', false)
  server.use(
    http.get('*/api/v1/workspaces', () => HttpResponse.json(catalogPage([catalogWorkspace]))),
    http.get('*/api/v1/workspaces/workspace-team', () => HttpResponse.json({ data: catalogWorkspace })),
    http.get('*/api/v1/subscriptions', () =>
      HttpResponse.json(catalogPage([{ ...catalogSubscription, lineCount: 2, seatsToday: 20 }]))
    ),
    http.get(`*/api/v1/subscriptions/${catalogSubscriptionId}`, () => HttpResponse.json({ data: catalogSubscription })),
    http.get('*/api/v1/me', () => HttpResponse.json({ data: { roles: ['IT_ADMIN'], employee: { id: 'actor' } } })),
    http.get('*/api/v1/plans/plan-standard', () => HttpResponse.json({ data: catalogPlan })),
    http.get('*/api/v1/plans/plan-premium', () =>
      HttpResponse.json({ data: { ...catalogPlan, id: 'plan-premium', name: 'Premium' } })
    ),
    http.get('*/api/v1/applications/application-team', () =>
      HttpResponse.json({ data: { id: 'application-team', name: 'Team App', vendor: catalogWorkspace.vendor } })
    )
  )
})
function mount(content: ReactNode, entry = '/dashboard/it-admin?tab=workspaces') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <QueryClientProvider client={client}>{content}</QueryClientProvider>
    </MemoryRouter>
  )
}

function RoutedCatalog() {
  const { activeTab, selectTab } = useItAdminTabs()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const labels = { location: 'Current location', back: 'History back' }
  return (
    <>
      <output aria-label={labels.location}>{params.toString()}</output>
      <button type='button' onClick={() => void navigate(-1)}>
        {labels.back}
      </button>
      <ItAdminScreen tab={activeTab} itemId={params.get('id') ?? undefined} onSelectTab={selectTab} />
    </>
  )
}

it('shows every plan of a multi-line subscription on the workspace list and opens its lines directly', async () => {
  mount(<ItWorkspacesView />)
  await screen.findByText('Company Team')
  const openSubscription = await screen.findByRole('button', { name: /Standard.*Premium/ })
  expect(screen.getByText(/01-12-2026/)).toBeInTheDocument()
  expect(screen.getByText(/01-12-2027/)).toBeInTheDocument()
  fireEvent.click(openSubscription)
  await screen.findByRole('heading', { name: 'Subscription lines' })
  expect(screen.getByRole('heading', { name: 'Premium' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('keeps subscription read errors visible and lets the user retry from the workspace list', async () => {
  server.use(http.get('*/api/v1/subscriptions', () => HttpResponse.json({}, { status: 503 })))
  mount(<ItWorkspacesView />)
  await screen.findByText('Company Team')
  const failure = await screen.findByRole('alert')
  server.use(
    http.get('*/api/v1/subscriptions', () => HttpResponse.json(catalogPage([{ ...catalogSubscription, lineCount: 2 }])))
  )
  fireEvent.click(within(failure).getByRole('button', { name: 'Try again' }))
  await screen.findByRole('button', { name: /Standard.*Premium/ })
})

it('redirects old catalog subscription links to their workspace and returns to that workspace', async () => {
  mount(<RoutedCatalog />, `/dashboard/it-admin?tab=dept-catalog&subscriptionId=${catalogSubscriptionId}`)
  await screen.findByRole('heading', { name: 'Subscription lines' })
  expect(screen.getByLabelText('Current location')).toHaveTextContent('tab=workspaces')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  await screen.findByRole('heading', { name: 'Company Team', level: 1 })
})

it.each([
  '?tab=stock-review&reviewMonth=2026-10&page=2',
  '?tab=stock-review&stockView=tasks&taskMonth=2026-10&taskState=OPEN&taskMine=false&page=2'
])('opens stock subscriptions in Workspaces and restores the source %s', async (source) => {
  const subject: StockReviewListResponseDtoDataItemsItem['subject'] = {
    kind: 'SUBSCRIPTION',
    id: catalogSubscriptionId,
    applicationName: 'Team App',
    planName: 'Standard'
  }
  server.use(
    http.get('*/api/v1/stock-reviews', () =>
      HttpResponse.json(
        catalogPage(
          [
            {
              subject,
              responsibleItAdmin: null,
              vacantSeats: 7,
              vendorMinimumSeats: null,
              vacantDays: 10,
              idleCost: { amount: '3500000', currency: 'VND' },
              paid: { amount: '5000000', currency: 'VND' },
              ratioPercent: '70.00',
              exceedsIdleRatio: true,
              labels: null,
              nextAdjustmentOn: null,
              vacatedFrom: [],
              task: null
            } satisfies StockReviewListResponseDtoDataItemsItem
          ],
          2,
          41,
          20
        )
      )
    ),
    http.get('*/api/v1/stock-idle-tasks', () =>
      HttpResponse.json(
        catalogPage(
          [
            {
              id: 'stock-task',
              subject,
              state: 'OPEN',
              month: '2026-10',
              ratioPercent: '70.00',
              assignee: null,
              dueOn: '2026-11-10',
              overdue: true,
              outcome: null,
              note: null,
              doneAt: null,
              doneBy: null,
              createdAt: '2026-11-01T01:00:00.000Z'
            } satisfies StockIdleTaskListResponseDtoDataItemsItem
          ],
          2,
          41,
          20
        )
      )
    )
  )
  mount(<RoutedCatalog />, `/dashboard/it-admin${source}`)
  fireEvent.click(await screen.findByRole('link', { name: 'Team App' }))
  await screen.findByRole('heading', { name: 'Subscription lines' })
  expect(new URLSearchParams(screen.getByLabelText('Current location').textContent ?? '').get('tab')).toBe('workspaces')
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  await screen.findByRole('link', { name: 'Team App' })
  expect(screen.getByLabelText('Current location').textContent).toBe(source.slice(1))
})

it('repairs a draft line price using the line version and keeps seat purchases unavailable', async () => {
  const draft = {
    ...catalogSubscription,
    status: 'DRAFT',
    missing: ['UNIT_PRICE'],
    lines: [{ ...catalogLine, monthlyUnitPrice: { amount: '0', currency: 'VND' } }]
  }
  const writes: unknown[] = []
  server.use(
    http.get(`*/api/v1/subscriptions/${catalogSubscriptionId}`, () => HttpResponse.json({ data: draft })),
    http.patch('*/api/v1/subscription-lines/line-standard', async ({ request }) => {
      writes.push(await request.json())
      return HttpResponse.json({ data: { ...catalogLine, monthlyUnitPrice: { amount: '600000', currency: 'VND' } } })
    })
  )
  mount(<SubscriptionDetail id={catalogSubscriptionId} onBack={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Detailed actions' }))
  const edit = screen.getByRole('button', { name: 'Edit line price' })
  await waitFor(() => expect(edit).toBeEnabled())
  fireEvent.click(edit)
  const dialog = await screen.findByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('Monthly unit price (VND)'), { target: { value: '600000' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
  await waitFor(() =>
    expect(writes).toEqual([
      {
        monthlyUnitPrice: { amount: '600000', currency: 'VND' },
        minimumSeats: null,
        expectedUpdatedAt: '2026-12-05T02:00:00.000Z'
      }
    ])
  )
  expect(screen.queryByRole('button', { name: 'Record seat purchase' })).not.toBeInTheDocument()
})

it('restores plan editing from the catalog setup screen', async () => {
  mount(<CatalogPlanSetup plan={catalogPlan} applicationKind='SAAS' onBack={vi.fn()} onOpenWorkspaces={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Edit plan' }))
  const dialog = await screen.findByRole('dialog')
  expect(await within(dialog).findByDisplayValue('Standard')).toBeInTheDocument()
})

it('shows active subscription lines and seat availability without an initial seat import', async () => {
  mount(<SubscriptionDetail id={catalogSubscriptionId} onBack={vi.fn()} />)
  await screen.findByRole('heading', { name: 'Subscription lines' })
  expect(screen.getByRole('heading', { name: 'Standard', level: 3 })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Premium', level: 3 })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Import existing seats/i })).not.toBeInTheDocument()
  expect(screen.queryByLabelText(/CSV file/i)).not.toBeInTheDocument()
})

it('lists all workspaces and subscriptions even when an old URL contains application and plan filters', async () => {
  const workspaceQueries: string[] = []
  const subscriptionQueries: string[] = []
  server.use(
    http.get('*/api/v1/workspaces', ({ request }) => {
      workspaceQueries.push(new URL(request.url).searchParams.get('vendorId') ?? '')
      return HttpResponse.json(
        catalogPage([
          catalogWorkspace,
          {
            ...catalogWorkspace,
            id: 'workspace-other',
            name: 'Other Workspace',
            vendor: { id: 'other-vendor', name: 'Other Vendor' }
          }
        ])
      )
    }),
    http.get('*/api/v1/subscriptions', ({ request }) => {
      const params = new URL(request.url).searchParams
      subscriptionQueries.push(`${params.get('workspaceId')}/${params.get('planId')}`)
      return HttpResponse.json(catalogPage([{ ...catalogSubscription, lineCount: 1 }]))
    })
  )
  mount(<RoutedCatalog />, '/dashboard/it-admin?tab=workspaces&applicationId=application-team&planId=plan-premium')
  await screen.findByRole('button', { name: 'Other Workspace' })
  await screen.findAllByRole('button', { name: /Team App.*Standard/ })
  expect(workspaceQueries).toEqual([''])
  await waitFor(() => expect(subscriptionQueries.sort()).toEqual(['workspace-other/null', 'workspace-team/null']))
})

it('can reach later subscription pages without leaving the workspace list', async () => {
  server.use(
    http.get('*/api/v1/subscriptions', ({ request }) => {
      const params = new URL(request.url).searchParams
      const page = Number(params.get('page') ?? 1)
      return HttpResponse.json(
        catalogPage(
          [
            {
              ...catalogSubscription,
              id: `subscription-${page}`,
              planName: page === 1 ? 'First plan' : 'Later plan',
              lineCount: 1
            }
          ],
          page,
          6,
          5
        )
      )
    })
  )
  mount(<ItWorkspacesView />)
  await screen.findByRole('button', { name: /First plan/ })
  const region = screen.getByRole('region', { name: 'Subscriptions in this workspace' })
  fireEvent.click(within(region).getByRole('button', { name: 'Next' }))
  await screen.findByRole('button', { name: /Later plan/ })
  expect(screen.getByRole('button', { name: 'Company Team' })).toBeInTheDocument()
})

it('keeps workspace and subscription navigation without retaining obsolete plan filters', async () => {
  mount(<RoutedCatalog />, '/dashboard/it-admin?tab=workspaces&applicationId=application-team&planId=plan-premium')
  fireEvent.click(await screen.findByRole('button', { name: 'Company Team' }))
  await screen.findByRole('heading', { name: 'Company Team', level: 1 })
  fireEvent.click(await screen.findByRole('button', { name: /Standard.*Premium/ }))
  await screen.findByRole('heading', { name: 'Subscription lines' })
  expect(screen.getByLabelText('Current location')).toHaveTextContent(
    'tab=workspaces&id=workspace-team&subscriptionId=11111111-1111-4111-8111-111111111111'
  )
  expect(screen.getByLabelText('Current location')).not.toHaveTextContent('applicationId=')
  expect(screen.getByLabelText('Current location')).not.toHaveTextContent('planId=')
  fireEvent.click(screen.getByRole('button', { name: 'History back' }))
  await screen.findByRole('heading', { name: 'Company Team', level: 1 })
  expect(screen.queryByRole('heading', { name: 'Subscription lines' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'History back' }))
  await screen.findByRole('button', { name: 'Company Team' })
  expect(screen.getByLabelText('Current location')).not.toHaveTextContent('subscriptionId=')
})

it('keeps draft price changes disabled for another IT admin', async () => {
  server.use(
    http.get('*/api/v1/me', () =>
      HttpResponse.json({ data: { employee: { id: 'another-admin' }, roles: ['IT_ADMIN'] } })
    ),
    http.get(`*/api/v1/subscriptions/${catalogSubscriptionId}`, () =>
      HttpResponse.json({ data: { ...catalogSubscription, status: 'DRAFT', lines: [catalogLine] } })
    )
  )
  mount(<SubscriptionDetail id={catalogSubscriptionId} onBack={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Detailed actions' }))
  expect(screen.getByRole('button', { name: 'Edit line price' })).toBeDisabled()
})

it.each(['K1', 'K5'] as const)('keeps %s plan setup without an initial seat import', async (provisioningType) => {
  const plan = { ...catalogPlan, provisioningType }
  server.use(http.get('*/api/v1/plans/plan-standard', () => HttpResponse.json({ data: plan })))
  mount(
    <CatalogPlanSetup
      plan={plan}
      applicationKind={provisioningType === 'K5' ? 'INTERNAL' : 'SAAS'}
      onBack={vi.fn()}
      onOpenWorkspaces={vi.fn()}
    />
  )
  await screen.findByRole('heading', { name: 'Team App \u00b7 Standard' })
  expect(screen.getByRole('button', { name: 'Edit plan' })).toBeEnabled()
  expect(screen.queryByRole('button', { name: 'Import existing seats' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Create subscription' })).not.toBeInTheDocument()
})
