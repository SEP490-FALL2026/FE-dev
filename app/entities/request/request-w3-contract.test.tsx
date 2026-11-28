import { fireEvent, render, screen } from '@testing-library/react'
import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { TermMonthsField } from './components/term-months-field'
import { requestContractErrorKey } from './request-contract-errors'
import { RequestFlowSummary } from './components/request-flow-summary'
import { accessRequest } from '../../../test/fixtures/employee-api'

beforeEach(() => setAppLanguage('en', false))

it('allows an annual K1 term to reach preview without opening long-term use', () => {
  render(
    <form data-testid='request-form'>
      <TermMonthsField subject='K1' inputClassName='' />
    </form>
  )
  const term = screen.getByRole('spinbutton', { name: 'Term of use (months)' })
  fireEvent.change(term, { target: { value: '12' } })
  expect(term).toBeValid()
  expect(new FormData(screen.getByTestId('request-form') as HTMLFormElement).get('termMonths')).toBe('12')
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
})

it.each([
  ['K1_ANNUAL_TERM_FIXED', 'Annual K1 plans require a term of exactly 12 months.'],
  [
    'K1_ANNUAL_CONTRACT_TOO_SHORT',
    'The employment contract has less than 12 months left, so an annual K1 plan cannot be requested.'
  ]
])('explains the server refusal %s beside the existing term input', (refusal, message) => {
  render(<TermMonthsField subject='K1' refusal={refusal} inputClassName='' />)
  expect(screen.getByText(message)).toBeVisible()
  expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-invalid', 'true')
})

it.each([
  ['ACCESS_REQUEST.K1_ANNUAL_TERM_FIXED', 'termRefusal.K1_ANNUAL_TERM_FIXED'],
  ['ACCESS_REQUEST.K1_ANNUAL_CONTRACT_TOO_SHORT', 'termRefusal.K1_ANNUAL_CONTRACT_TOO_SHORT'],
  ['ACCESS_REQUEST.PLAN_BOUND_TO_DEVICE', 'planBoundToDevice'],
  ['EMPLOYEE.NOT_STARTED', 'employeeNotStarted']
])('maps %s by stable code for both role mutation handlers', (code, key) => {
  const error = new AxiosError('English server message', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 422,
    statusText: 'Unprocessable',
    config: { headers: new AxiosHeaders() },
    headers: {},
    data: { error: { code } }
  })
  expect(requestContractErrorKey(error)).toBe(key)
})

it('shows the optional vendor charge in existing request details without losing decimal precision', () => {
  render(
    <RequestFlowSummary
      request={{
        ...accessRequest,
        vendorChargeUntilRenewal: {
          until: '2026-12-31',
          amount: { amount: '9007199254740993.25', currency: 'VND' },
          mode: 'ONE_OFF'
        }
      }}
    />
  )
  expect(screen.getByText(/Vendor charges until/)).toBeVisible()
  expect(screen.getByText(/9,007,199,254,740,993.25/)).toBeVisible()
})
