import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { SuperAdminRemindersView } from './views/super-admin-reminders-view'

const parameterKeys = [
  'APPROVAL_SLA_WORKING_DAYS',
  'BACKLOG_ALERT_THRESHOLD',
  'ACTIVITY_WINDOW_MINUTES',
  'SPEND_SUBMISSION_WAIT_WORKING_DAYS'
] as const
const parameters = parameterKeys.map((key, position) => ({
  key,
  value: position === 1 ? 15 : 2,
  default: position === 1 ? 10 : 2,
  isDefault: position !== 1,
  unit: ['working days', 'steps', 'minutes per day', 'working days'][position],
  description: 'Raw backend description',
  constraints: { kind: 'int', min: 1, max: 30 },
  changedAt: position === 1 ? '2026-11-01T03:00:00Z' : null
}))

function mountParameters() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <SuperAdminRemindersView />
    </QueryClientProvider>
  )
}

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(async () => {
  await setAppLanguage('en', false)
})

it('shows one parameter group at a time and switches groups with tabs', async () => {
  server.use(
    http.get('*/api/v1/operating-parameters', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [
            { ...parameters[0], group: 'APPROVAL', groupLabel: 'Approval' },
            { ...parameters[2], group: 'USAGE', groupLabel: 'Usage' }
          ]
        }
      })
    )
  )
  mountParameters()
  const tabs = await screen.findAllByRole('tab')
  expect(tabs).toHaveLength(2)
  expect(screen.getByRole('heading', { name: 'Approval processing deadline' })).toBeVisible()
  expect(screen.queryByRole('heading', { name: 'Daily activity threshold' })).not.toBeInTheDocument()
  fireEvent.click(tabs[1])
  expect(tabs[1]).toHaveAttribute('aria-selected', 'true')
  expect(screen.queryByRole('heading', { name: 'Approval processing deadline' })).not.toBeInTheDocument()
})

it('opens the required reason form with the AI switch set to the requested value', async () => {
  let received: unknown
  let current = 'OFF'
  server.use(
    http.get('*/api/v1/operating-parameters', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [
            {
              ...parameters[0],
              key: 'AI_ENABLED',
              value: current,
              default: 'OFF',
              group: 'AI',
              constraints: { kind: 'enum', options: ['OFF', 'ON'] }
            }
          ]
        }
      })
    ),
    http.put('*/api/v1/operating-parameters/AI_ENABLED', async ({ request }) => {
      received = await request.json()
      current = 'ON'
      return HttpResponse.json({ success: true, data: {} })
    })
  )
  mountParameters()
  const toggle = await screen.findByRole('switch')
  expect(toggle).toHaveAttribute('aria-checked', 'false')
  fireEvent.click(toggle)
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByRole('switch')).toHaveAttribute('aria-checked', 'true')
  expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
  fireEvent.change(within(dialog).getByLabelText('Reason for the change'), { target: { value: 'Enable AI' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(received).toEqual({ value: 'ON', reason: 'Enable AI' }))
  await waitFor(() => expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true'))
  fireEvent.click(screen.getByRole('switch'))
  const offDialog = screen.getByRole('dialog')
  expect(within(offDialog).getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  fireEvent.click(within(offDialog).getByRole('button', { name: 'Cancel' }))
  expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true')
})

it('sends numeric values, preserves failed drafts and prevents duplicate saves', async () => {
  let calls = 0
  let release: (() => void) | undefined
  let received: unknown
  server.use(
    http.get('*/api/v1/operating-parameters', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [
            {
              key: 'SEAT_PURCHASE_INVOICE_DUE_WORKING_DAYS',
              value: 3,
              default: 3,
              isDefault: true,
              unit: 'days',
              description: '',
              constraints: { kind: 'int', min: 1, max: 30 },
              changedAt: null
            }
          ]
        }
      })
    ),
    http.put('*/api/v1/operating-parameters/SEAT_PURCHASE_INVOICE_DUE_WORKING_DAYS', async ({ request }) => {
      calls += 1
      received = await request.json()
      await new Promise<void>((resolve) => {
        release = resolve
      })
      return HttpResponse.json(
        { success: false, error: { code: 'PARAMETER.VALUE_INVALID', requestId: 'req-1' } },
        { status: 422 }
      )
    })
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <SuperAdminRemindersView />
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  fireEvent.change(screen.getByLabelText('Current value'), { target: { value: '7' } })
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Reason for the change'), {
    target: { value: '  Updated operational policy  ' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(calls).toBe(1))
  expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
  expect(received).toEqual({ value: 7, reason: 'Updated operational policy' })
  release?.()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled())
  expect(screen.getByLabelText('Current value')).toHaveValue(7)
  expect(screen.getByLabelText('Reason for the change')).toHaveValue('  Updated operational policy  ')
  expect(calls).toBe(1)
})

it.each([
  ['vi', 'Thời hạn xử lý phê duyệt', 'Ngày làm việc', 'Đang dùng mặc định', 'Đã tùy chỉnh'],
  ['en', 'Approval processing deadline', 'Working days', 'Using default', 'Customized']
] as const)(
  'localizes parameter names, units and value states in %s',
  async (language, name, unit, defaultState, customState) => {
    await setAppLanguage(language, false)
    server.use(
      http.get('*/api/v1/operating-parameters', () => HttpResponse.json({ success: true, data: { items: parameters } }))
    )
    mountParameters()
    expect(await screen.findByRole('heading', { name })).toBeInTheDocument()
    expect(screen.getAllByText(unit).length).toBeGreaterThan(0)
    expect(screen.getAllByText(defaultState)).toHaveLength(3)
    expect(screen.getByText(customState)).toBeInTheDocument()
    expect(document.querySelector('time[datetime="2026-11-01T03:00:00Z"]')).not.toBeNull()
    expect(screen.queryByText('2026-11-01T03:00:00Z')).not.toBeInTheDocument()
    for (const key of parameterKeys) expect(screen.queryByText(key, { exact: true })).not.toBeInTheDocument()
    for (const rawUnit of ['working days', 'steps', 'minutes per day'])
      expect(screen.queryByText(rawUnit, { exact: true })).not.toBeInTheDocument()
    expect(screen.queryByText('Raw backend description')).not.toBeInTheDocument()
  }
)

it('keeps new API parameters visible with safe label and unit fallbacks', async () => {
  server.use(
    http.get('*/api/v1/operating-parameters', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [{ ...parameters[0], key: 'NEW_PARAMETER', unit: 'unrecognized backend unit' }]
        }
      })
    )
  )
  mountParameters()
  expect(await screen.findByRole('heading', { name: 'Other parameter' })).toBeInTheDocument()
  expect(screen.queryByText('NEW_PARAMETER')).not.toBeInTheDocument()
  expect(screen.getByText('Unit label unavailable')).toBeInTheDocument()
  expect(screen.queryByText('unrecognized backend unit')).not.toBeInTheDocument()
})

it('uses the translated parameter name in editing and history and distinguishes current from previous values', async () => {
  server.use(
    http.get('*/api/v1/operating-parameters', () =>
      HttpResponse.json({ success: true, data: { items: [parameters[0]] } })
    ),
    http.get('*/api/v1/operating-parameters/APPROVAL_SLA_WORKING_DAYS/history', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [
            { value: 2, from: '2026-11-01T03:00:00Z', until: null },
            { value: 3, from: '2026-10-01T03:00:00Z', until: '2026-11-01T03:00:00Z' }
          ],
          hasMore: true
        }
      })
    )
  )
  mountParameters()
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  expect(screen.getByRole('dialog')).toHaveTextContent('Approval processing deadline')
  expect(screen.getByRole('dialog')).not.toHaveTextContent(parameterKeys[0])
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  fireEvent.click(screen.getByRole('button', { name: 'History' }))
  expect(await screen.findByRole('heading', { name: 'History · Approval processing deadline' })).toBeInTheDocument()
  expect(await screen.findByText('Currently applied')).toBeInTheDocument()
  expect(screen.getByText('No longer applied')).toBeInTheDocument()
  expect(screen.getByText('Earlier changes are not included in this response.')).toBeInTheDocument()
})

it('shows labels and groups returned by BE even for new parameter keys', async () => {
  await setAppLanguage('vi', false)
  server.use(
    http.get('*/api/v1/operating-parameters', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [
            {
              ...parameters[0],
              key: 'NEW_PARAMETER',
              label: 'Tên mới từ BE',
              group: 'WORKFLOW',
              groupLabel: 'Nhóm từ BE',
              unitLabel: 'ngày từ BE'
            }
          ]
        }
      })
    )
  )
  mountParameters()
  expect(await screen.findByRole('heading', { name: 'Tên mới từ BE' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Nhóm từ BE' })).toBeInTheDocument()
  expect(screen.getByText('ngày từ BE')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Sửa' }))
  expect(screen.getByRole('dialog')).toHaveTextContent('Tên mới từ BE')
})

it('uses BE enum labels and sends the selected enum code', async () => {
  await setAppLanguage('vi', false)
  let received: unknown
  server.use(
    http.get('*/api/v1/operating-parameters', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [
            {
              ...parameters[0],
              key: 'RULE_SCHEDULE_G1_G2',
              value: 'DAILY',
              default: 'DAILY',
              label: 'Lịch chạy luật',
              constraints: {
                kind: 'enum',
                options: ['DAILY', 'WEEKLY'],
                optionLabels: { DAILY: 'Hằng ngày', WEEKLY: 'Hằng tuần' }
              }
            }
          ]
        }
      })
    ),
    http.put('*/api/v1/operating-parameters/RULE_SCHEDULE_G1_G2', async ({ request }) => {
      received = await request.json()
      return HttpResponse.json({ success: true, data: {} })
    })
  )
  mountParameters()
  fireEvent.click(await screen.findByRole('button', { name: 'Sửa' }))
  fireEvent.click(screen.getByRole('radio', { name: 'Hằng tuần' }))
  expect(screen.getByRole('radio', { name: 'Hằng tuần' })).toBeChecked()
  fireEvent.change(screen.getByLabelText('Lý do thay đổi'), { target: { value: 'Theo lịch vận hành đã duyệt' } })
  fireEvent.click(screen.getByRole('button', { name: 'Lưu' }))
  await waitFor(() => expect(received).toEqual({ value: 'WEEKLY', reason: 'Theo lịch vận hành đã duyệt' }))
})

it('keeps unsupported constraint kinds read only', async () => {
  server.use(
    http.get('*/api/v1/operating-parameters', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [
            {
              ...parameters[0],
              constraints: { kind: 'future' },
              value: { hours: 2 }
            }
          ]
        }
      })
    )
  )
  mountParameters()
  expect(await screen.findByRole('button', { name: 'Edit' })).toBeDisabled()
  expect(screen.getByText('{"hours":2}')).toBeInTheDocument()
})

it('labels the AI provider modes and sends the selected contract code', async () => {
  let received: unknown
  server.use(
    http.get('*/api/v1/operating-parameters', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [
            {
              ...parameters[0],
              key: 'AI_PROVIDER_MODE',
              value: 'SIMULATED',
              default: 'SIMULATED',
              constraints: { kind: 'enum', options: ['SIMULATED', 'MODEL'] }
            }
          ]
        }
      })
    ),
    http.put('*/api/v1/operating-parameters/AI_PROVIDER_MODE', async ({ request }) => {
      received = await request.json()
      return HttpResponse.json({ success: true, data: {} })
    })
  )
  mountParameters()
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  expect(screen.getByRole('radio', { name: 'Simulated — not AI' })).toBeChecked()
  fireEvent.click(screen.getByRole('radio', { name: 'Model service' }))
  fireEvent.change(screen.getByLabelText('Reason for the change'), {
    target: { value: 'Approved provider configuration' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(received).toEqual({ value: 'MODEL', reason: 'Approved provider configuration' }))
})

it.each(['K2_INVOICE_VARIANCE_THRESHOLD_PERCENT', 'FX_CARD_FEE_BP'])(
  'keeps Finance parameter %s read only for Super Admin',
  async (key) => {
    server.use(
      http.get('*/api/v1/operating-parameters', () =>
        HttpResponse.json({
          success: true,
          data: {
            items: [{ ...parameters[0], key }]
          }
        })
      )
    )
    mountParameters()
    expect(await screen.findByRole('button', { name: 'Edit' })).toBeDisabled()
  }
)

it('localizes the card fee basis-point unit in English', async () => {
  server.use(
    http.get('*/api/v1/operating-parameters', () =>
      HttpResponse.json({
        success: true,
        data: { items: [{ ...parameters[0], key: 'FX_CARD_FEE_BP', unit: 'basis points', unitLabel: 'điểm cơ bản' }] }
      })
    )
  )
  mountParameters()
  expect(await screen.findByText('Basis points')).toBeInTheDocument()
})

it.each(['en', 'vi'] as const)(
  'presents the newest operational deadlines in %s without leaking BE fallback text',
  async (language) => {
    await setAppLanguage(language, false)
    server.use(
      http.get('*/api/v1/operating-parameters', () =>
        HttpResponse.json({
          success: true,
          data: {
            items: [
              {
                ...parameters[0],
                key: 'REVOCATION_DUE_WORKING_DAYS',
                label: 'Hạn thu hồi thường (ghost seat)',
                description: 'RAW CONTRACT DESCRIPTION',
                group: 'PROVISIONING',
                groupLabel: 'Cấp và thu hồi quyền'
              },
              {
                ...parameters[0],
                key: 'GRANT_SLA_WORKING_DAYS',
                label: 'Hạn cấp quyền sau khi phê duyệt',
                description: 'RAW CONTRACT DESCRIPTION'
              },
              {
                ...parameters[0],
                key: 'PURCHASE_INVOICE_CONFIRM_WORKING_DAYS',
                label: 'Hạn Finance ký hóa đơn mua hàng',
                description: 'RAW CONTRACT DESCRIPTION'
              }
            ]
          }
        })
      )
    )
    mountParameters()
    const heading = await screen.findByRole('heading', {
      name: language === 'en' ? 'Unused access revocation deadline' : 'Hạn thu hồi thường (ghost seat)'
    })
    expect(
      within(heading.closest('article')!).getByRole('button', { name: language === 'en' ? 'Edit' : 'Sửa' })
    ).toBeEnabled()
    expect(screen.queryAllByText('RAW CONTRACT DESCRIPTION')).toHaveLength(0)
  }
)
