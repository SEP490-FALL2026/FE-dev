import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render as renderWithRouter, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { ReactElement } from 'react'
import { expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItOptimizationView } from './it-optimization-view'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
function render(element: ReactElement) {
  return renderWithRouter(<MemoryRouter>{element}</MemoryRouter>)
}
function scopeResponse(url?: string) {
  if (url?.endsWith('/me')) return { data: { roles: ['IT_ADMIN'], employee: { id: 'it-1' } } }
  if (url?.endsWith('/departments'))
    return {
      data: {
        items: [{ id: 'dept-1', itAdmin: { usable: true, employeeId: 'it-1' } }],
        pagination: { totalPages: 1 }
      }
    }
  if (url?.endsWith('/technical-members'))
    return {
      data: {
        items: [{ id: 'holder-1' }],
        pagination: { totalPages: 1 }
      }
    }
}
it('explains monitoring eligibility and identifies empty seats without a holder', async () => {
  await setAppLanguage('en', false)
  vi.mocked(customAxios).mockResolvedValue({
    data: {
      items: [
        {
          id: 'monitor',
          group: 'G3',
          state: 'OPEN',
          tier: 'MONITOR',
          application: { applicationName: 'Figma' },
          plan: { planName: 'Pro' },
          holder: { employeeCode: 'EMP-1' }
        },
        {
          id: 'waiting',
          group: 'G4',
          state: 'AWAITING_DECISION',
          tier: 'REVIEW',
          application: { applicationName: 'Figma' },
          plan: { planName: 'Pro' },
          holder: { employeeCode: 'EMP-2' }
        },
        {
          id: 'vacant',
          group: 'G1',
          state: 'OPEN',
          tier: null,
          application: { applicationName: 'Figma' },
          plan: { planName: 'Pro' },
          holder: null
        }
      ],
      pagination: { totalItems: 3 }
    }
  } as never)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ItOptimizationView />
    </QueryClientProvider>
  )
  expect(await screen.findByText('Available seat · no holder')).toBeInTheDocument()
  expect(screen.getByText('Never active · Monitoring')).toBeInTheDocument()
  expect(screen.getByText('No recent usage · Needs review')).toBeInTheDocument()
  expect(screen.getAllByRole('checkbox')).toHaveLength(1)
  expect(screen.getByText(/Only open monitoring recommendations can be sent early/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select EMP-1 · Figma' }))
  expect(screen.getByRole('button', { name: 'Send to department head' })).toBeEnabled()
})
it('shows recommendations by software and employee code without exposing the holder name or internal ID', async () => {
  await setAppLanguage('en', false)
  vi.mocked(customAxios).mockResolvedValue({
    data: {
      items: [
        {
          id: 'internal-id',
          group: 'G3',
          state: 'AWAITING_DECISION',
          tier: 'REVIEW',
          application: { applicationName: 'Workspace' },
          plan: { planName: 'Business' },
          holder: { employeeId: 'holder-id', employeeCode: 'EMP-001' },
          inactiveDays: 45
        }
      ],
      pagination: { totalItems: 1 }
    }
  } as never)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ItOptimizationView />
    </QueryClientProvider>
  )
  expect(await screen.findByText('Workspace · Business')).toBeInTheDocument()
  expect(screen.getByText('EMP-001')).toBeInTheDocument()
  expect(screen.queryByText('holder-id')).not.toBeInTheDocument()
  expect(screen.queryByText('internal-id')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Details' })).toBeInTheDocument()
})
it('loads the current recommendation details when opening a row', async () => {
  await setAppLanguage('en', false)
  const item = {
    id: 'rec-1',
    group: 'G3',
    state: 'AWAITING_DECISION',
    application: { applicationName: 'Workspace' },
    plan: { planName: 'Business' },
    holder: { fullName: 'Alex' },
    inactiveDays: 45
  }
  const request = vi.mocked(customAxios)
  request.mockReset()
  request.mockImplementation(async (config) =>
    config.url?.endsWith('/rec-1')
      ? { data: { recommendation: { ...item, inactiveDays: 50 } } }
      : { data: { items: [item], pagination: { totalItems: 1 } } }
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ItOptimizationView />
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Details' }))
  await waitFor(() => expect(request.mock.calls.some(([config]) => config.url?.endsWith('/rec-1'))).toBe(true))
  expect(await screen.findByText('50 days')).toBeInTheDocument()
})
it('opens a reclaim task for an eligible departed employee after confirmation', async () => {
  await setAppLanguage('en', false)
  const item = {
    id: 'rec-2',
    group: 'G2',
    state: 'OPEN',
    canReclaim: true,
    application: { applicationName: 'Workspace' },
    plan: { planName: 'Business' },
    holder: { fullName: 'Alex', employeeId: 'holder-1' },
    inactiveDays: null
  }
  const request = vi.mocked(customAxios)
  request.mockReset()
  request.mockImplementation(async (config) => {
    const scope = scopeResponse(config.url)
    if (scope) return scope
    if (config.method === 'POST') return { data: {} }
    if (config.url?.endsWith('/rec-2')) return { data: { recommendation: item } }
    return { data: { items: [item], pagination: { totalItems: 1 } } }
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <ItOptimizationView />
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Details' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Start reclaim' }))
  expect(request.mock.calls.some(([config]) => config.method === 'POST')).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() =>
    expect(
      request.mock.calls.some(([config]) => config.method === 'POST' && config.url?.endsWith('/rec-2/reclaim'))
    ).toBe(true)
  )
})
it('requires a reason to return a reclaim decision to the department head', async () => {
  await setAppLanguage('en', false)
  const item = {
    id: 'rec-3',
    group: 'G3',
    state: 'RECLAIM_DECIDED',
    canReclaim: false,
    application: { applicationName: 'Workspace' },
    plan: { planName: 'Business' },
    holder: { fullName: 'Alex', employeeId: 'holder-1' },
    inactiveDays: 45
  }
  const request = vi.mocked(customAxios)
  request.mockReset()
  request.mockImplementation(
    async (config) =>
      scopeResponse(config.url) ??
      (config.method === 'POST'
        ? { data: {} }
        : config.url?.endsWith('/rec-3')
          ? { data: { recommendation: item } }
          : { data: { items: [item], pagination: { totalItems: 1 } } })
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <ItOptimizationView />
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Details' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Return to department head' }))
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'ab' } })
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Activity resumed' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() =>
    expect(
      request.mock.calls.some(
        ([config]) =>
          config.url?.endsWith('/rec-3/return') &&
          JSON.stringify(config.data) === JSON.stringify({ reason: 'Activity resumed' })
      )
    ).toBe(true)
  )
})
