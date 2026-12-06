import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { employeeId, employeeProfile, pageResponse, planId } from '../../../../../test/fixtures/employee-api'
import { departmentSoftwareEntry, softwareProposal } from '../../../../../test/fixtures/personnel-flows'
import { DepartmentSoftware } from './components/department-software'

const server = setupServer(
  http.get('*/api/v1/me', () => HttpResponse.json({ data: employeeProfile })),
  http.get('*/api/v1/departments/:id/software-list', () => HttpResponse.json(pageResponse([departmentSoftwareEntry]))),
  http.get('*/api/v1/department-software-proposals', () =>
    HttpResponse.json(
      pageResponse([
        {
          ...softwareProposal,
          proposedBy: { ...softwareProposal.proposedBy, employeeId: planId },
          state: 'PENDING',
          decisionReason: null,
          decidedAt: null
        }
      ])
    )
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  server.events.removeAllListeners()
})
beforeEach(async () => {
  await setAppLanguage('en', false)
})

function Location() {
  const location = useLocation()
  const navigate = useNavigate()
  const labels = { location: 'Current URL', back: 'History back' }
  return (
    <>
      <output aria-label={labels.location}>{location.search}</output>
      <button onClick={() => navigate(-1)}>{labels.back}</button>
    </>
  )
}

function mount(search = `/?tab=department-software&departmentId=${employeeId}`, canManage = true) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[search]}>
        <DepartmentSoftware
          departmentId={employeeId}
          departmentName='Engineering'
          onBack={() => undefined}
          canManage={canManage}
        />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

it('shows only configuration by default and only fetches proposals after switching tabs', async () => {
  const reads: string[] = []
  server.events.on('request:start', ({ request }) => {
    reads.push(new URL(request.url).pathname)
  })
  mount()
  expect(await screen.findByText('Team collaboration')).toBeInTheDocument()
  expect(screen.queryByRole('combobox', { name: 'Proposal status' })).not.toBeInTheDocument()
  expect(reads.some((path) => path.includes('department-software-proposals'))).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Manager proposals' }))
  expect(await screen.findByText('Design collaboration')).toBeInTheDocument()
  expect(screen.queryByText('Team collaboration')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Choose packages' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Manager proposals' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByLabelText('Current URL')).toHaveTextContent(`departmentId=${employeeId}&softwareView=proposals`)
  fireEvent.click(screen.getByRole('button', { name: 'History back' }))
  expect(await screen.findByText('Team collaboration')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Software configuration' })).toHaveAttribute('aria-pressed', 'true')
})

it('restores the proposals screen from the URL without loading configuration', async () => {
  const configurationReads: string[] = []
  server.use(
    http.get('*/api/v1/departments/:id/software-list', ({ request }) => {
      configurationReads.push(request.url)
      return HttpResponse.json(pageResponse([departmentSoftwareEntry]))
    })
  )
  mount(`/?departmentId=${employeeId}&softwareView=proposals`)
  expect(await screen.findByText('Design collaboration')).toBeInTheDocument()
  expect(configurationReads).toHaveLength(0)
  expect(screen.queryByText('Team collaboration')).not.toBeInTheDocument()
})

it('refreshes configuration when an accepted proposal is opened in the other tab', async () => {
  let accepted = false
  server.use(
    http.post('*/api/v1/department-software-proposals/:id/acceptance', () => {
      accepted = true
      return HttpResponse.json({
        success: true,
        data: { proposal: { ...softwareProposal, state: 'ACCEPTED' }, entryId: departmentSoftwareEntry.entryId }
      })
    }),
    http.get('*/api/v1/departments/:id/software-list', () =>
      HttpResponse.json(
        pageResponse([
          { ...departmentSoftwareEntry, note: accepted ? 'Accepted manager suggestion' : 'Team collaboration' }
        ])
      )
    )
  )
  mount()
  expect(await screen.findByText('Team collaboration')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Manager proposals' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Accept' }))
  await waitFor(() => expect(accepted).toBe(true))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Accept' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Software configuration' }))
  expect(await screen.findByText('Accepted manager suggestion')).toBeInTheDocument()
})

it('retains read-only restrictions in both screens', async () => {
  mount(undefined, false)
  expect(await screen.findByText('Team collaboration')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Choose packages' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Manager proposals' }))
  expect(await screen.findByText('Design collaboration')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument()
})

it('lets proposals load independently when the configuration API fails', async () => {
  server.use(
    http.get('*/api/v1/departments/:id/software-list', () =>
      HttpResponse.json({ error: { code: 'INTERNAL_ERROR' } }, { status: 500 })
    )
  )
  mount()
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Choose packages' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Manager proposals' }))
  expect(await screen.findByText('Design collaboration')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('falls back to configuration for an unknown tab without losing the department context', async () => {
  mount(`/?departmentId=${employeeId}&softwareView=unknown`)
  expect(await screen.findByText('Team collaboration')).toBeInTheDocument()
  expect(screen.getByText('Engineering')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Software configuration' })).toHaveAttribute('aria-pressed', 'true')
})

it('blocks tab and department navigation while a proposal decision is being submitted', async () => {
  let finishRequest = () => {}
  const response = new Promise<void>((resolve) => {
    finishRequest = resolve
  })
  server.use(
    http.post('*/api/v1/department-software-proposals/:id/acceptance', async () => {
      await response
      return HttpResponse.json({
        success: true,
        data: { proposal: { ...softwareProposal, state: 'ACCEPTED' }, entryId: departmentSoftwareEntry.entryId }
      })
    })
  )
  mount(`/?departmentId=${employeeId}&softwareView=proposals`)
  fireEvent.click(await screen.findByRole('button', { name: 'Accept' }))
  try {
    await waitFor(() => expect(screen.getByRole('button', { name: 'Accept' })).toBeDisabled())
    expect(screen.getByRole('button', { name: 'Software configuration' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Back to departments' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Software configuration' }))
    expect(screen.getByRole('combobox', { name: 'Proposal status' })).toBeInTheDocument()
  } finally {
    finishRequest()
  }
  await waitFor(() => expect(screen.getByRole('button', { name: 'Software configuration' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Software configuration' }))
  expect(await screen.findByText('Team collaboration')).toBeInTheDocument()
})
