import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, expect, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { pageResponse } from '../fixtures/employee-api'

export const server = setupServer()
export const id = '38de7ac4-231e-44c6-889b-96929c5d3691'
export const ok = (data: unknown) => HttpResponse.json({ success: true, data })
export const get = (path: string, data: unknown) => http.get('*/api/v1/' + path, () => ok(data))
export const list = (path: string, items: unknown[]) =>
  http.get('*/api/v1/' + path, () => HttpResponse.json(pageResponse(items)))
export const noop = () => undefined
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  vi.restoreAllMocks()
  server.resetHandlers()
  window.history.replaceState(null, '', '/')
})
beforeEach(async () => {
  await setAppLanguage('vi', false)
  server.use(
    list('it-admins', [{ employeeId: 'it', fullName: 'An QA' }]),
    list('workspaces', []),
    list('departments', []),
    get('onboarding-checklist', {
      steps: [{ step: 4, key: 'SEATS', status: 'DONE', reasons: [], facts: { assignments: 17, closed: true } }]
    })
  )
})
export function mount(component: React.ReactNode, entry = '/') {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[entry]}>{component}</MemoryRouter>
    </QueryClientProvider>
  )
}
export const button = (name: string) => screen.getByRole('button', { name })
export const input = (element: HTMLElement, value: string) => fireEvent.change(element, { target: { value } })
export async function choose(index: number, name: string) {
  await waitFor(() => expect(screen.getAllByRole('combobox')[index]).toBeEnabled())
  fireEvent.click(screen.getAllByRole('combobox')[index])
  fireEvent.click(await screen.findByText(name))
}
