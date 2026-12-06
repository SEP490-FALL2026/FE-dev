import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { apiClient } from '~/shared/api/axios-client'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { CycleDetail } from './components/cycle-detail'

const vnd = (amount: string) => ({ amount, currency: 'VND' })

describe('Budget cycle edit', () => {
  const previousAdapter = apiClient.defaults.adapter
  let requests: InternalAxiosRequestConfig[] = []
  let status = 'OPEN'
  let reserveEditable: boolean | undefined

  const reply = (config: InternalAxiosRequestConfig, data: unknown) => ({
    config,
    status: 200,
    statusText: 'OK',
    headers: new AxiosHeaders(),
    data
  })
  const cycle = () => ({
    year: 2027,
    submissionDeadline: '2026-11-02',
    decisionDeadline: '2026-12-02',
    annualCeiling: vnd('500000000'),
    sharedPoolReserve: vnd('50000000'),
    available: vnd('450000000'),
    priorities: null,
    status,
    ...(reserveEditable === undefined
      ? {}
      : {
          reserveEditable,
          sharedPoolReserveEffective: '60000000',
          sharedPoolTransferred: '+10000000',
          reserveShareWarning: true
        }),
    openedAt: status === 'DRAFT' ? null : '2026-10-01T00:00:00Z'
  })

  beforeEach(async () => {
    requests = []
    status = 'OPEN'
    reserveEditable = undefined
    await setAppLanguage('en', false)
    apiClient.defaults.adapter = async (config) => {
      requests.push(config)
      const url = config.url ?? ''
      if (url.endsWith('/package'))
        return reply(config, {
          success: true,
          message: 'OK',
          data: {
            year: 2027,
            available: null,
            proposalsTotal: null,
            versionsTotal: null,
            overBy: null,
            proposalsOverAvailable: false,
            departments: []
          }
        })
      if (url.endsWith('/baseline'))
        return reply(config, {
          success: true,
          message: 'OK',
          data: {
            basis: 'HOLDER_DEPARTMENT',
            year: 2027,
            currency: 'VND',
            computedAt: '2026-11-10T00:00:00Z',
            departmentsTotal: 0,
            departments: [],
            sharedPoolUnallocated: null
          }
        })
      return reply(config, { success: true, message: 'OK', data: cycle() })
    }
  })
  afterEach(() => {
    apiClient.defaults.adapter = previousAdapter
  })

  const mount = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CycleDetail year={2027} onBack={() => undefined} />
      </QueryClientProvider>
    )

  it('edits an open cycle and sends only what changed, with a reason for a new ceiling', async () => {
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Edit cycle' }))
    const ceiling = screen.getByDisplayValue('500,000,000')
    fireEvent.change(ceiling, { target: { value: '600000000' } })
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/Reason for the new amount/), { target: { value: 'Leadership raised it' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(requests.some((request) => request.method === 'patch')).toBe(true))
    const patch = requests.find((request) => request.method === 'patch')
    expect(patch?.url?.endsWith('/budget-cycles/2027')).toBe(true)
    expect(JSON.parse(patch?.data)).toEqual({
      annualCeiling: { amount: '600000000' },
      reason: 'Leadership raised it'
    })
  })

  it('marks shared-pool reserve aria-invalid when it exceeds the annual ceiling', async () => {
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Edit cycle' }))
    const reserve = screen.getByDisplayValue('50,000,000')
    fireEvent.change(reserve, { target: { value: '600000000' } })
    expect(reserve).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  })

  it('locks the cycle once it is locked: no edit, no open or delete', async () => {
    status = 'LOCKED'
    mount()
    expect(await screen.findByText(/The cycle locked after the submission deadline/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Edit cycle' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Open cycle' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Delete draft' })).toBeNull()
  })

  it('offers opening and deleting while the cycle is in draft', async () => {
    status = 'DRAFT'
    mount()
    expect(await screen.findByRole('button', { name: 'Open cycle' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Delete draft' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Edit cycle' })).toBeTruthy()
  })

  it('sends only reserve and reason when the API allows reserve edits after lock', async () => {
    status = 'LOCKED'
    reserveEditable = true
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Edit shared-pool reserve' }))
    expect(screen.queryByDisplayValue('500,000,000')).toBeNull()
    fireEvent.change(screen.getByDisplayValue('50,000,000'), { target: { value: '0' } })
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/Reason for the new amount/), { target: { value: 'Updated allocation' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(requests.some((request) => request.method === 'patch')).toBe(true))
    expect(JSON.parse(requests.find((request) => request.method === 'patch')?.data)).toEqual({
      sharedPoolReserve: { amount: '0' },
      reason: 'Updated allocation'
    })
  })
})
