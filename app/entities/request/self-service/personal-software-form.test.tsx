import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { PersonalSoftwareForm } from './personal-software-form'
const page = (items: unknown[]) => ({
  data: { items, pagination: { page: 1, pageSize: 30, totalPages: 1, totalItems: items.length } }
})
const application = { id: 'app', name: 'Internal Workspace', costsMoney: false, canSubmit: true }
const plan = {
  id: 'plan',
  name: 'Internal plan',
  costsMoney: false,
  canSubmit: true,
  provisioningType: 'K5',
  application
}
let writes: { path: string; body: unknown }[] = []
const server = setupServer(
  http.get('*/api/v1/requestable-applications', () => HttpResponse.json(page([application]))),
  http.get('*/api/v1/requestable-plans', () => HttpResponse.json(page([plan]))),
  http.get('*/api/v1/requestable-plans/plan', () => HttpResponse.json({ data: plan })),
  http.get('*/api/v1/group-request-candidates', () =>
    HttpResponse.json(
      page([
        { employeeId: 'person1', fullName: 'Person One' },
        { employeeId: 'person2', fullName: 'Person Two' }
      ])
    )
  ),
  http.post('*/api/v1/access-requests/preview', () => HttpResponse.json({ data: { preview: { canSubmit: true } } })),
  http.post('*/api/v1/group-requests/check', () =>
    HttpResponse.json({
      data: {
        tooFewLines: null,
        tooManyLines: null,
        termRefusal: null,
        lines: [
          { employeeId: 'person1', ok: true },
          { employeeId: 'person2', ok: true }
        ]
      }
    })
  ),
  http.post('*/api/v1/access-requests', async ({ request }) => {
    writes.push({ path: new URL(request.url).pathname.replace(/^.*(?=\/api\/v1\/)/, ''), body: await request.json() })
    await delay(40)
    return HttpResponse.json({ data: { request: { id: 'created' } } })
  }),
  http.post('*/api/v1/group-requests', async ({ request }) => {
    writes.push({ path: new URL(request.url).pathname.replace(/^.*(?=\/api\/v1\/)/, ''), body: await request.json() })
    await delay(40)
    return HttpResponse.json({ data: { request: { id: 'created' } } })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  writes = []
  await setAppLanguage('en', false)
})
it.each([false, true])(
  'submits internal software through its separate %s group route after checking eligibility',
  async (group) => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <PersonalSoftwareForm
          group={group}
          onCreated={() => {}}
          onReview={() => {}}
          onBusyChange={() => {}}
          onDirty={() => {}}
        />
      </QueryClientProvider>
    )
    fireEvent.focus(screen.getByRole('combobox', { name: 'Software' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Internal Workspace' }))
    fireEvent.focus(screen.getByRole('combobox', { name: 'Software plan' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Internal plan' }))
    fireEvent.change(screen.getByLabelText('Reason for this item'), { target: { value: '  Team work  ' } })
    fireEvent.change(screen.getByLabelText(/^Term of use/), { target: { value: '3' } })
    if (group) {
      for (const name of ['Person One', 'Person Two']) {
        fireEvent.focus(screen.getByRole('combobox', { name: 'Beneficiaries' }))
        fireEvent.click(await screen.findByRole('option', { name }))
      }
    }
    await waitFor(() => expect(screen.getByRole('button', { name: 'Check this item' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Check this item' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send request' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toEqual({
      path: group ? '/api/v1/group-requests' : '/api/v1/access-requests',
      body: {
        planId: 'plan',
        businessReason: 'Team work',
        termMonths: 3,
        ...(group ? { lines: [{ employeeId: 'person1' }, { employeeId: 'person2' }] } : {})
      }
    })
  }
)

it('requires a checked replacement source and sends it to both preview and submit', async () => {
  const previews: unknown[] = []
  const paidPlan = { ...plan, name: 'Premium plan', costsMoney: true, provisioningType: 'K2' }
  server.use(
    http.get('*/api/v1/requestable-plans', () => HttpResponse.json(page([paidPlan]))),
    http.get('*/api/v1/requestable-plans/plan', () => HttpResponse.json({ data: paidPlan })),
    http.post('*/api/v1/access-requests/preview', async ({ request }) => {
      const body = (await request.json()) as { switchFromAssignmentId?: string }
      previews.push(body)
      return HttpResponse.json({
        data: {
          preview: {
            canSubmit: body.switchFromAssignmentId === 'assignment-standard',
            limits: { refusal: body.switchFromAssignmentId ? null : 'HOLDS_OTHER_PLAN' },
            otherPlansHeld: [
              {
                assignmentId: 'assignment-standard',
                planId: 'standard',
                planName: 'Standard plan',
                provisioningType: 'K2',
                monthlyPrice: { amount: '250000', currency: 'VND' },
                paidThroughOn: '2026-12-31',
                revocationUnderWay: false
              }
            ]
          }
        }
      })
    })
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PersonalSoftwareForm
        group={false}
        onCreated={() => {}}
        onReview={() => {}}
        onBusyChange={() => {}}
        onDirty={() => {}}
      />
    </QueryClientProvider>
  )
  fireEvent.focus(screen.getByRole('combobox', { name: 'Software' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Internal Workspace' }))
  fireEvent.focus(screen.getByRole('combobox', { name: 'Software plan' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Premium plan' }))
  fireEvent.change(screen.getByLabelText('Reason for this item'), { target: { value: 'Design work' } })
  fireEvent.change(screen.getByLabelText(/^Term of use/), { target: { value: '3' } })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Check this item' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Check this item' }))
  const source = await screen.findByRole('radio', { name: /Standard plan/ })
  expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled()
  fireEvent.click(source)
  fireEvent.click(screen.getByRole('checkbox', { name: /replaces Standard plan/ }))
  expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Check this item' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Send request' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Send request' }))
  await waitFor(() => expect(writes).toHaveLength(1))
  expect(previews[1]).toEqual({ planId: 'plan', termMonths: 3, switchFromAssignmentId: 'assignment-standard' })
  expect(writes[0].body).toEqual({
    planId: 'plan',
    businessReason: 'Design work',
    termMonths: 3,
    switchFromAssignmentId: 'assignment-standard'
  })
})
