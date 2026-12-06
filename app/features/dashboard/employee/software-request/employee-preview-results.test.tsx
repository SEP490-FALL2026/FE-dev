import type { ComponentProps } from 'react'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import type { PreviewResponseDtoDataPreview } from '~/shared/api/generated/model'
import { requestPreview, person } from '../../../../../test/fixtures/employee-api'
import { EmployeePreviewResults } from './components/employee-preview-results'

type Preview = PreviewResponseDtoDataPreview
const chain: Preview['chain'] = [
  {
    sequence: 1,
    kind: 'NEED',
    role: 'MANAGER',
    assignee: person,
    expectedWorkingDays: 2,
    explanation: null,
    waitingReason: null
  }
]
const previewOf = (index: number, changes: Partial<Preview> = {}): Preview => ({
  ...requestPreview,
  chain,
  budgetYear: 2026,
  plan: {
    ...requestPreview.plan,
    planId: `plan-${index}`,
    applicationName: `Software ${index}`,
    planName: `Plan ${index}`
  },
  costEstimate: {
    ...requestPreview.costEstimate,
    basis: 'NO_PROFILE',
    estimatedCost: { amount: '400000', currency: 'VND' }
  },
  ...changes
})
function mount(previews: Preview[]) {
  const result = (preview: Preview) => ({ fingerprint: '', canSubmit: preview.canSubmit, preview })
  const workflow: ComponentProps<typeof EmployeePreviewResults>['workflow'] = {
    members: [],
    previewResult: {
      ...result(previews[0]),
      canSubmit: previews.every((p) => p.canSubmit),
      additional: previews.slice(1).map(result)
    }
  }
  return render(
    <MemoryRouter>
      <EmployeePreviewResults
        workflow={workflow}
        termAsked
        additionalTermAsked={previews.slice(1).map(() => true)}
        individual
        sources={{}}
        disabled={false}
        onSwitch={vi.fn()}
        onSelectionChange={vi.fn()}
      />
    </MemoryRouter>
  )
}
beforeEach(() => setAppLanguage('en', false))

it('summarizes six plans with one quota, tax note, budget year and shared approval chain', () => {
  mount(Array.from({ length: 6 }, (_, index) => previewOf(index + 1)))
  const list = screen.getByRole('list', { name: 'Software preview list' })
  expect(within(list).getAllByRole('listitem')).toHaveLength(6)
  expect(screen.getAllByText('Weekly new-access limit')).toHaveLength(1)
  expect(screen.getAllByText('Test Employee')).toHaveLength(1)
  expect(screen.getAllByText(/No tax profile/)).toHaveLength(1)
  expect(screen.getAllByText('2026')).toHaveLength(1)
  expect(screen.getByText('6/6 ready to submit')).toBeVisible()
})

it('shows a shared limit refusal once and keeps the open-request link on its software row', () => {
  const limits = { ...requestPreview.limits, openNewCount: 10, openNewMax: 10, refusal: 'OPEN_LIMIT_REACHED' as const }
  mount([
    previewOf(1, { canSubmit: false, limits }),
    previewOf(2, { canSubmit: false, limits: { ...limits, refusal: 'HAS_OPEN_REQUEST', openRequestId: 'open-plan-2' } })
  ])
  const rows = within(screen.getByRole('list', { name: 'Software preview list' })).getAllByRole('listitem')
  expect(within(rows[0]).queryByRole('link')).not.toBeInTheDocument()
  expect(within(rows[1]).getByRole('link', { name: 'Open existing request' })).toHaveAttribute(
    'href',
    '/?tab=request-detail&id=open-plan-2'
  )
  expect(screen.getAllByText(/weekly limit of new requests/i)).toHaveLength(1)
  expect(screen.getByText('0/2 ready to submit')).toBeVisible()
})

it('keeps different assignees, budget years and limit snapshots scoped to the right software', () => {
  mount([
    previewOf(1),
    previewOf(2, {
      chain: [{ ...chain[0], assignee: { ...person, employeeId: 'other-manager', fullName: 'Other Manager' } }],
      budgetYear: 2027,
      limits: { ...requestPreview.limits, openNewCount: 2 }
    })
  ])
  const flow = screen.getByRole('region', { name: 'Expected workflow' })
  expect(within(flow).getByText('Test Employee')).toBeVisible()
  expect(within(flow).getByText('Other Manager')).toBeVisible()
  expect(within(flow).getByText('Software 2 · Plan 2')).toBeVisible()
  expect(screen.getByText('2027')).toBeVisible()
  expect(screen.getAllByText('Weekly new-access limit')).toHaveLength(2)
})

it('shows unpriced software without a zero estimate and preserves currencies per plan', () => {
  mount([
    previewOf(1, {
      costEstimate: {
        ...requestPreview.costEstimate,
        basis: 'NO_PRICE',
        estimatedCost: { amount: '0', currency: 'VND' }
      }
    }),
    previewOf(2, {
      costEstimate: {
        ...requestPreview.costEstimate,
        estimatedCost: { amount: '9007199254740993.25', currency: 'USD' }
      }
    })
  ])
  const rows = within(screen.getByRole('list', { name: 'Software preview list' })).getAllByRole('listitem')
  expect(within(rows[0]).getByText('No price yet')).toBeVisible()
  expect(rows[0]).not.toHaveTextContent('VND')
  expect(rows[1]).toHaveTextContent('9,007,199,254,740,993.25')
  expect(rows[1]).toHaveTextContent('$9,007,199,254,740,993.25')
})

it('keeps one quota snapshot but scopes its refusal when another plan has transfer-grace exemption', () => {
  mount([
    previewOf(1, { canSubmit: false, limits: { ...requestPreview.limits, refusal: 'OPEN_LIMIT_REACHED' } }),
    previewOf(2, { limitExemption: 'TRANSFER_GRACE' })
  ])
  const shared = screen.getByRole('region', { name: 'Shared information' })
  expect(within(shared).getAllByText('Weekly new-access limit')).toHaveLength(1)
  expect(within(shared).getByRole('status')).toHaveTextContent('Applies to: Software 1 · Plan 1')
  expect(within(shared).getByRole('status')).not.toHaveTextContent('Software 2')
  expect(screen.getByText('1/2 ready to submit')).toBeVisible()
})

it('keeps duration and cost labels accessible in the desktop column layout', () => {
  mount([previewOf(1)])
  const row = within(screen.getByRole('list', { name: 'Software preview list' })).getByRole('listitem')
  expect(within(row).getByText('Duration')).toHaveClass('@3xl:sr-only')
  expect(within(row).getByText('Estimated cost')).toHaveClass('@3xl:sr-only')
})
