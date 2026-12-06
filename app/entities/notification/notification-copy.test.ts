import { describe, expect, it } from 'vitest'
import { notificationMessages as enMessages } from '~/shared/i18n/locales/en/notification-messages'
import { notificationMessages as viMessages } from '~/shared/i18n/locales/vi/notification-messages'
import { notificationBodyTemplate } from './notification-copy'

const w1w2Codes = [
  'DEVICE_RETURN_OVERDUE',
  'DEVICE_RETURN_WAITING',
  'DEPARTMENT_IT_SUBSTITUTE_APPOINTED',
  'DEPARTMENT_IT_SUBSTITUTE_ENDED',
  'DEPARTMENT_IT_COVERAGE_MISSING',
  'UNPLACED_WORK_WAITING',
  'UNPLACED_WORK_DESIGNATED',
  'SAAS_ISSUE_AWAITING_ASSIGNEE'
] as const

describe('notificationBodyTemplate W1-W3 fallback messages', () => {
  it('uses the supplied collection scope and purpose in both languages', () => {
    const params = {
      activityDefinition: 'Recorded application activity',
      dataKinds: 'Application activity dates.',
      purpose: 'Software cost review.',
      retentionMonths: 6
    }
    for (const messages of [enMessages, viMessages]) {
      const compiled = notificationBodyTemplate('USAGE_TRACKING_NOTICE', messages.USAGE_TRACKING_NOTICE.body, params)
      expect(compiled).toContain('{{dataKinds}}')
      expect(compiled).toContain('{{purpose}}')
      expect(compiled).toContain('{{activityDefinition}}')
      expect(compiled).toContain('{{retentionMonths}}')
    }
  })

  it.each(w1w2Codes)('renders non-empty en and vi fallback copy for %s', (code) => {
    expect(enMessages[code].title).toBeTruthy()
    expect(viMessages[code].title).toBeTruthy()
    expect(notificationBodyTemplate(code, enMessages[code].body, {})).not.toBe('')
    expect(notificationBodyTemplate(code, viMessages[code].body, {})).not.toBe('')
  })

  it('renders BUDGET_NEXT_YEAR_MISSING for both costCenterCount and costCenterId params', () => {
    const uuid = '3f6c2a1e-7b4d-4c8e-9a21-000000000101'
    for (const messages of [enMessages, viMessages]) {
      const raw = messages.BUDGET_NEXT_YEAR_MISSING.body
      const withCount = notificationBodyTemplate('BUDGET_NEXT_YEAR_MISSING', raw, { year: 2027, costCenterCount: 3 })
      expect(withCount).toContain('{{year}}')
      expect(withCount).toContain('{{costCenterCount}}')
      expect(withCount).not.toContain('{{costCenterId}}')

      const withCode = notificationBodyTemplate('BUDGET_NEXT_YEAR_MISSING', raw, {
        year: 2027,
        costCenterId: 'CC-ENG'
      })
      expect(withCode).toContain('{{costCenterId}}')
      expect(withCode).not.toContain('{{costCenterCount}}')

      const withUuid = notificationBodyTemplate('BUDGET_NEXT_YEAR_MISSING', raw, { year: 2027, costCenterId: uuid })
      expect(withUuid).toContain('{{year}}')
      expect(withUuid).not.toBe('')
    }
  })

  it('renders IT_ADMIN_HANDOVER_RECEIVED with workspaces and licenseLots even when fromEmployeeId is a UUID', () => {
    const uuid = '3f6c2a1e-7b4d-4c8e-9a21-000000000101'
    for (const messages of [enMessages, viMessages]) {
      const raw = messages.IT_ADMIN_HANDOVER_RECEIVED.body
      const compiled = notificationBodyTemplate('IT_ADMIN_HANDOVER_RECEIVED', raw, {
        fromEmployeeId: uuid,
        subscriptions: 2,
        applications: 3,
        workspaces: 1,
        licenseLots: 4
      })
      expect(compiled).not.toBe('')
      expect(compiled).toContain('{{subscriptions}}')
      expect(compiled).toContain('{{applications}}')
      expect(compiled).toContain('{{workspaces}}')
      expect(compiled).toContain('{{licenseLots}}')
      expect(compiled).not.toContain('{{fromEmployeeId}}')
    }
  })
})
