import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, expect, it, vi } from 'vitest'
import {
  device,
  registrationId,
  deviceId,
  server,
  mount,
  openDevice,
  pageData
} from '../../../test/fixtures/device-privacy'
afterEach(cleanup)

it('submits a stop request for the registration once and reloads the authoritative pending state', async () => {
  let pending = false
  let finish: () => void = () => undefined
  const response = new Promise<void>((resolve) => {
    finish = resolve
  })
  const posted = vi.fn()
  server.use(
    http.get('*/api/v1/me/devices', () => HttpResponse.json(pageData([{ ...device, stopRequestPending: pending }]))),
    http.post('*/api/v1/me/device-registrations/:id/stop-requests', async ({ request, params }) => {
      expect(params.id).toBe(registrationId)
      posted(await request.json())
      await response
      pending = true
      return HttpResponse.json(
        { data: { stopRequest: { id: 'stop-1', deviceId, registrationId, state: 'OPEN', invalidReason: null } } },
        { status: 201 }
      )
    })
  )
  mount()
  await openDevice()
  const button = screen.getByRole('button', { name: 'Request collection stop' })
  fireEvent.click(button)
  fireEvent.click(button)
  await waitFor(() => expect(posted).toHaveBeenCalledTimes(1))
  expect(posted).toHaveBeenCalledWith({})
  finish()
  expect(await screen.findByText('A collection stop request is awaiting IT.')).toBeVisible()
  expect(button).toBeDisabled()
  expect(screen.queryByText('Collection stopped')).not.toBeInTheDocument()
})
it.each(['DUPLICATE', 'ALREADY_STOPPED', 'REGISTRATION_ENDED'])(
  'does not treat INVALID %s with HTTP 201 as success',
  async (reason) => {
    const posted = vi.fn()
    server.use(
      http.post('*/api/v1/me/device-registrations/:id/stop-requests', async () => {
        posted()
        return HttpResponse.json(
          { data: { stopRequest: { id: 'stop-1', registrationId, state: 'INVALID', invalidReason: reason } } },
          { status: 201 }
        )
      })
    )
    const client = mount()
    await openDevice()
    fireEvent.click(screen.getByRole('button', { name: 'Request collection stop' }))
    await waitFor(() => expect(posted).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(client.isMutating()).toBe(0))
    expect(screen.getByRole('button', { name: 'Request collection stop' })).toBeDisabled()
    expect(screen.queryByText('A collection stop request is awaiting IT.')).not.toBeInTheDocument()
  }
)
it('blocks an uncertain write until the current registration is successfully checked', async () => {
  const posted = vi.fn()
  server.use(
    http.post('*/api/v1/me/device-registrations/:id/stop-requests', () => {
      posted()
      return HttpResponse.json({ error: { code: 'INTERNAL_SERVER_ERROR' } }, { status: 500 })
    })
  )
  mount()
  await openDevice()
  fireEvent.click(screen.getByRole('button', { name: 'Request collection stop' }))
  expect(await screen.findByRole('button', { name: 'Check current status' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Request collection stop' })).toBeDisabled()
  expect(posted).toHaveBeenCalledTimes(1)
})
it('keeps the pending state after reopening the device list', async () => {
  server.use(
    http.get('*/api/v1/me/devices', () => HttpResponse.json(pageData([{ ...device, stopRequestPending: true }])))
  )
  mount()
  expect(await screen.findByText('A collection stop request is awaiting IT.')).toBeVisible()
  await openDevice()
  expect(screen.getByRole('button', { name: 'Request collection stop' })).toBeDisabled()
})
