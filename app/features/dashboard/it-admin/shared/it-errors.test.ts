import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { getItError } from './hooks/it-errors'

function failure(status: number, code: string, method = 'post') {
  return new AxiosError('sensitive backend message', undefined, { headers: new AxiosHeaders(), method }, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { error: { code, requestId: 'trace-1', message: 'sensitive backend message' } }
  })
}

describe('IT failure feedback', () => {
  it('explains a future employee start without treating it as a retryable failure', () => {
    expect(getItError(failure(409, 'EMPLOYEE.NOT_STARTED')).key).toBe('employeeNotStarted')
  })
  it.each([
    'ACCESS_REQUEST.ASSESSMENT_NOT_IN_CHARGE',
    'OFFBOARDING_CASE.NOT_IN_CHARGE',
    'GHOST_SEAT.NOT_IN_CHARGE',
    'DEPARTMENT_TRANSFER.NOT_IN_CHARGE',
    'DEPARTMENT_SOFTWARE.NOT_IN_CHARGE',
    'DEPARTMENT.OUT_OF_SCOPE',
    'DEVICE.NOT_IN_CHARGE',
    'DEVICE_RETURN_TASK.NOT_IN_CHARGE',
    'DEVICE_STOP_REQUEST.NOT_IN_CHARGE'
  ])('explains the assigned IT scope for %s', (code) => {
    expect(getItError(failure(403, code)).key).toBe('notInCharge')
  })
  it('identifies an invalid company account during provisioning', () => {
    expect(getItError(failure(422, 'PROVISIONING.PERSONAL_ACCOUNT')).key).toBe('personalAccount')
  })
  it('requires another administrator for self revocation', () => {
    expect(getItError(failure(403, 'PROVISIONING.ANOTHER_IT_ADMIN_NEEDED')).key).toBe('anotherAdmin')
  })
  it('reports uncertain writes without suggesting automatic retry', () => {
    expect(getItError(failure(503, 'UNAVAILABLE')).key).toBe('unknownOutcome')
    expect(getItError(failure(503, 'UNAVAILABLE', 'get')).key).toBe('unavailable')
  })
  it('keeps missing resources distinct from permission failures', () => {
    expect(getItError(failure(404, 'MISSING')).key).toBe('missing')
    expect(getItError(failure(403, 'FORBIDDEN')).key).toBe('forbidden')
  })
})
