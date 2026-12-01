import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItHandoverPanel } from './components/it-handover-panel'

it('keeps pending IT responsibility handover readable without an IT mutation button', async () => {
  await setAppLanguage('en', false)
  const legacyProps = {
    source: { kind: 'offboarding' as const, id: 'case-1' },
    leavingEmployeeId: 'it-1',
    canAct: true,
    invalidates: [],
    handover: { state: 'PENDING', applications: 2, subscriptions: 3, handedOver: null }
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ItHandoverPanel {...legacyProps} />
    </QueryClientProvider>
  )
  expect(screen.getByRole('heading')).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.getByText(/Super Admin/)).toBeInTheDocument()
})
