import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { needItem } from '../../../../../test/fixtures/manager-integration'
import { ManagerNeedQueue } from './components/manager-need-queue'

const server = setupServer(
  http.get('*/api/v1/decision-analyses', () =>
    HttpResponse.json({
      data: { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 }, truncated: false }
    })
  ),
  http.get('*/api/v1/need-decisions', () =>
    HttpResponse.json({
      success: true,
      data: {
        items: [
          { ...needItem, dueOn: '2000-01-01', softwareName: 'Overdue tool', plan: null },
          {
            ...needItem,
            requestId: 'future-request',
            stepId: 'future-step',
            dueOn: '2999-01-01',
            softwareName: 'Future tool',
            plan: null
          }
        ],
        pagination: { page: 1, pageSize: 20, totalItems: 2, totalPages: 1 }
      }
    })
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())

it('marks overdue waiting steps without marking a future due date', async () => {
  await setAppLanguage('en', false)
  const onOpen = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ManagerNeedQueue onOpen={onOpen} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await screen.findByText('Overdue tool')
  expect(within(screen.getByRole('row', { name: /Overdue tool/ })).getByText('Overdue')).toBeInTheDocument()
  expect(within(screen.getByRole('row', { name: /Future tool/ })).queryByText('Overdue')).not.toBeInTheDocument()
  expect(onOpen).not.toHaveBeenCalled()
})

it('loads assessment annotations on demand and refreshes the open assessment queue after invalidation', async () => {
  let label = 'Initial finding'
  server.use(
    http.get('*/api/v1/decision-analyses', () =>
      HttpResponse.json({
        data: {
          items: [
            {
              requestId: needItem.requestId,
              employeeId: null,
              ticketRef: null,
              stepKind: 'NEED',
              level: 'CONSIDER',
              provisional: false,
              mainFinding: { code: 'TEST', label },
              policyPassed: { passed: 1, total: 2 }
            }
          ],
          pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 },
          truncated: false
        }
      })
    )
  )
  await setAppLanguage('en', false)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ManagerNeedQueue onOpen={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  const row = await screen.findByRole('row', { name: /Overdue tool/ })
  expect(within(row).queryByText(/Initial finding/)).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
  const queue = within(screen.getByRole('dialog'))
  expect(await queue.findByText(/Initial finding/)).toBeVisible()
  label = 'Updated finding'
  await client.invalidateQueries({ predicate: (query) => String(query.queryKey[0]).endsWith('/decision-analyses') })
  expect(await queue.findByText(/Updated finding/)).toBeVisible()
  expect(queue.queryByText(/Initial finding/)).not.toBeInTheDocument()
})

it('does not show an internal beneficiary identifier in group assessment annotations', async () => {
  const beneficiaryId = 'e8308b33-197c-4730-9a26-642fef8bfb46'
  server.use(
    http.get('*/api/v1/need-decisions', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [{ ...needItem, type: 'GROUP_GRANT', softwareName: 'Group tool', plan: null }],
          pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }
        }
      })
    ),
    http.get('*/api/v1/decision-analyses', () =>
      HttpResponse.json({
        data: {
          items: [
            {
              requestId: needItem.requestId,
              employeeId: beneficiaryId,
              ticketRef: null,
              stepKind: 'NEED',
              level: 'CONSIDER',
              provisional: false,
              mainFinding: null,
              policyPassed: { passed: 0, total: 0 }
            }
          ],
          pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 },
          truncated: false
        }
      })
    )
  )
  await setAppLanguage('en', false)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ManagerNeedQueue onOpen={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await screen.findByRole('row', { name: /Group tool/ })
  fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
  const queue = within(screen.getByRole('dialog'))
  expect(await queue.findByText(/Consider/)).toBeVisible()
  expect(queue.queryByText(new RegExp(beneficiaryId))).not.toBeInTheDocument()
})
