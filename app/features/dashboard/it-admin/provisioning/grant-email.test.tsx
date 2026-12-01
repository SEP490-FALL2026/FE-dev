import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ProvisioningGrantQueue } from './components/provisioning-grant-queue'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
let workEmail: string | null
let provisioningType: 'K1' | 'K2' | 'K4' | 'K5'
let grouped: boolean

beforeEach(async () => {
  vi.resetAllMocks()
  await setAppLanguage('en', false)
  workEmail = 'alice@company.example'
  provisioningType = 'K1'
  grouped = false
  request.mockImplementation(async (config) => {
    if (config.method === 'POST') return { data: { task: { id: 'task-1' } } }
    if (config.url?.endsWith('/grant-queue'))
      return {
        data: {
          items: [
            {
              requestId: 'request-1',
              type: grouped ? 'GROUP_GRANT' : 'GRANT',
              state: 'WAITING',
              stock: {
                kind: provisioningType === 'K2' ? 'SEATS' : provisioningType === 'K4' ? 'KEYS' : 'NONE',
                free: 1,
                inRevocation: 0
              },
              beneficiary: { employeeId: 'employee-1', fullName: 'Alice', workEmail },
              plan: { planId: 'plan-1', applicationName: 'App', planName: 'Personal' }
            }
          ],
          pagination: { totalItems: 1 }
        }
      }
    if (config.url?.endsWith('/plans/plan-1')) return { data: { provisioningType } }
    return { data: { items: [{ id: 'subscription-1', planName: 'Personal' }], pagination: { totalItems: 1 } } }
  })
})

async function openGrant(allowSubmit = true) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ProvisioningGrantQueue onCreated={vi.fn()} />
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Start grant' }))
  if (allowSubmit) await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
}

it('prefills the beneficiary work email and lets the server use it by default', async () => {
  await openGrant()
  expect(screen.getByLabelText('Account email')).toHaveValue('alice@company.example')
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(request.mock.calls.some(([config]) => config.method === 'POST')).toBe(true))
  expect(request.mock.calls.find(([config]) => config.method === 'POST')?.[0].data).toEqual({ requestId: 'request-1' })
})

it('sends an alternative email entered by IT', async () => {
  await openGrant()
  fireEvent.change(screen.getByLabelText('Account email'), { target: { value: 'other@company.example' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(request.mock.calls.some(([config]) => config.method === 'POST')).toBe(true))
  expect(request.mock.calls.find(([config]) => config.method === 'POST')?.[0].data).toEqual({
    requestId: 'request-1',
    accountIdentifier: 'other@company.example'
  })
})

it.each(['', '   ', '  alice@company.example  '])('omits a cleared or unchanged company email: %j', async (value) => {
  await openGrant()
  fireEvent.change(screen.getByLabelText('Account email'), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(request.mock.calls.some(([config]) => config.method === 'POST')).toBe(true))
  expect(request.mock.calls.find(([config]) => config.method === 'POST')?.[0].data).toEqual({ requestId: 'request-1' })
})

it.each(['K1', 'K2', 'K4', 'K5'] as const)(
  'uses the selected beneficiary email for a grouped %s grant',
  async (type) => {
    provisioningType = type
    grouped = true
    workEmail = 'beneficiary@company.example'
    await openGrant()
    expect(screen.getByLabelText('Account email')).toHaveValue('beneficiary@company.example')
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(request.mock.calls.some(([config]) => config.method === 'POST')).toBe(true))
    expect(request.mock.calls.find(([config]) => config.method === 'POST')?.[0].data).toEqual({
      requestId: 'request-1',
      beneficiaryEmployeeId: 'employee-1'
    })
  }
)

it.each(['K1', 'K2', 'K4', 'K5'] as const)(
  'blocks missing work email for %s, including direct submit',
  async (type) => {
    provisioningType = type
    workEmail = null
    await openGrant(false)
    fireEvent.submit(screen.getByRole('button', { name: 'Confirm' }).closest('form')!)
    expect(request.mock.calls.some(([config]) => config.method === 'POST')).toBe(false)
  }
)

it('blocks a missing work email even if IT enters another address or submits the form directly', async () => {
  workEmail = null
  await openGrant(false)
  expect(
    screen.getByText('No work email on the employee profile. Ask a Super Admin to add it before granting access.')
  ).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Account email'), { target: { value: 'other@company.example' } })
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
  fireEvent.submit(screen.getByRole('button', { name: 'Confirm' }).closest('form')!)
  expect(request.mock.calls.some(([config]) => config.method === 'POST')).toBe(false)
})

it('does not reuse the requester or another beneficiary email when choosing a person in a group', async () => {
  request.mockImplementation(async (config) => {
    if (config.method === 'POST') return { data: { task: { id: 'task-bob' } } }
    if (config.url?.endsWith('/plans/plan-1')) return { data: { provisioningType: 'K1' } }
    return {
      data: {
        items: [
          { employeeId: 'alice', fullName: 'Alice', workEmail: 'alice@company.example' },
          { employeeId: 'bob', fullName: 'Bob', workEmail: 'bob@company.example' }
        ].map((beneficiary) => ({
          requestId: 'group-1',
          type: 'GROUP_GRANT',
          state: 'WAITING',
          beneficiary,
          requester: { employeeId: 'requester', workEmail: 'requester@company.example' },
          stock: { kind: 'NONE', free: 0, inRevocation: 0 },
          plan: { planId: 'plan-1', applicationName: 'App', planName: 'Personal' }
        })),
        pagination: { totalItems: 2 }
      }
    }
  })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ProvisioningGrantQueue onCreated={vi.fn()} />
    </QueryClientProvider>
  )
  fireEvent.click((await screen.findAllByRole('button', { name: 'Start grant' }))[1])
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
  expect(screen.getByLabelText('Account email')).toHaveValue('bob@company.example')
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(request.mock.calls.some(([config]) => config.method === 'POST')).toBe(true))
  expect(request.mock.calls.find(([config]) => config.method === 'POST')?.[0].data).toEqual({
    requestId: 'group-1',
    beneficiaryEmployeeId: 'bob'
  })
})
