import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { SaasIssueResponseDtoData } from '~/shared/api/generated/model/saas-issues'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { IssueTransitionDialog } from './components/issue-transition-dialog'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))

it('retains the draft and prevents submit after the assigned IT scope changes', async () => {
  await setAppLanguage('en', false)
  const client = new QueryClient()
  const issue = { id: 'issue-1', state: 'NEW' } as NonNullable<SaasIssueResponseDtoData>
  const form = (canAct: boolean) => (
    <QueryClientProvider client={client}>
      <IssueTransitionDialog issue={issue} canAct={canAct} mode='transition' queryKeys={[]} onClose={vi.fn()} />
    </QueryClientProvider>
  )
  const view = render(form(true))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Support draft' } })
  view.rerender(form(false))
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  fireEvent.submit(screen.getByRole('textbox').closest('form')!)
  expect(customAxios).not.toHaveBeenCalled()
  expect(screen.getByRole('textbox')).toHaveValue('Support draft')
})
