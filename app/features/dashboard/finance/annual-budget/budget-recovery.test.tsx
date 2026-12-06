import { fireEvent, screen, waitFor } from '@testing-library/react'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '~/shared/api/axios-client'
import { FinanceBudgetNegotiationView } from './views/finance-budget-negotiation-view'
import {
  apiLine,
  apiPage,
  apiResponse,
  budgetSideList,
  apiVersion,
  budgetTestLanguage,
  renderBudget
} from './budget-test-fixtures'

describe('budget recovery workflows', () => {
  const originalAdapter = apiClient.defaults.adapter
  let offline: boolean
  let currentVersion = apiVersion
  let requests: InternalAxiosRequestConfig[]
  beforeEach(async () => {
    await budgetTestLanguage()
    offline = false
    currentVersion = apiVersion
    requests = []
    apiClient.defaults.adapter = async (config) => {
      const sideList = budgetSideList(config)
      if (sideList) return sideList
      requests.push(config)
      if (offline) throw new AxiosError('Offline', 'ERR_NETWORK', config)
      if (config.method === 'post' && config.url?.endsWith('/budget-versions'))
        return apiResponse(config, {
          version: { ...apiVersion, id: 'replacement-version', rejectedPredecessorId: apiVersion.id }
        })
      return apiResponse(config, config.url?.endsWith('/lines') ? apiPage([apiLine]) : { version: currentVersion })
    }
  })
  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter
  })

  it('rebuilds a rejected version from its original proposal with exact figures', async () => {
    currentVersion = {
      ...apiVersion,
      state: 'REJECTED',
      base: { amount: '900000000000.25', currency: 'USD' },
      reserve: { amount: '90000000000.025', currency: 'USD' },
      reservePercent: 10,
      total: { amount: '990000000000.275', currency: 'USD' }
    }
    const navigate = vi.fn()
    renderBudget(<FinanceBudgetNegotiationView itemId={apiVersion.id} onSelectTab={navigate} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Rebuild rejected version' }))
    const base = screen.getByLabelText(/^Base amount/) as HTMLInputElement
    expect(base.value).toBe('900,000,000,000.25')
    fireEvent.click(screen.getByRole('button', { name: 'Save version' }))
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('budget-negotiation', { id: 'replacement-version' }))
    const request = requests.find((item) => item.method === 'post' && item.url?.endsWith('/budget-versions'))
    expect(JSON.parse(request?.data)).toEqual({
      source: 'PROPOSAL',
      proposalId: 'proposal-1',
      base: { amount: '900000000000.25' },
      reserve: { amount: '90000000000.025' }
    })
  })

  it('keeps figure edit draft when the write fails', async () => {
    currentVersion = { ...apiVersion, reserve: { amount: '100', currency: 'USD' } }
    renderBudget(<FinanceBudgetNegotiationView itemId={apiVersion.id} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Edit figures' }))
    fireEvent.change(screen.getByLabelText(/^Base amount/), { target: { value: '1234.56' } })
    fireEvent.change(screen.getByLabelText(/Reason for changing the base/), { target: { value: 'Offline update' } })
    offline = true
    fireEvent.click(screen.getByRole('button', { name: 'Save version' }))
    await waitFor(() =>
      expect(
        requests.some((item) => item.method !== 'get' && item.url?.endsWith(`/budget-versions/${apiVersion.id}`))
      ).toBe(true)
    )
    expect(screen.getByLabelText(/^Base amount/)).toHaveValue('1,234.56')
    expect(screen.getByLabelText(/Reason for changing the base/)).toHaveValue('Offline update')
  })

  it('can retry a failed version load and recover the detail view', async () => {
    offline = true
    renderBudget(<FinanceBudgetNegotiationView itemId={apiVersion.id} />)
    const retry = await screen.findByRole('button', { name: 'Try again' })
    offline = false
    fireEvent.click(retry)
    expect(await screen.findByRole('button', { name: 'Edit figures' })).toBeEnabled()
  })
})
