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
  it.each([
    ['PROVISIONING.PLAN_BOUND_TO_DEVICE', 'planBoundToDevice'],
    ['ACCESS_REQUEST.PLAN_BOUND_TO_DEVICE', 'planBoundToDevice'],
    ['SUBSCRIPTION.WORKSPACE_REQUIRED', 'subscriptionWorkspaceRequired'],
    ['SUBSCRIPTION.K1_HAS_NO_SUBSCRIPTION', 'subscriptionK1HasNoSubscription'],
    ['SUBSCRIPTION.PERPETUAL_IS_LICENSE_LOT', 'subscriptionPerpetualIsLicenseLot'],
    ['SUBSCRIPTION.PRIMARY_RETIRED', 'subscriptionPrimaryRetired'],
    ['LICENSE_LOT.KEYS_EXCEED_LICENSES', 'lotKeysExceedLicenses'],
    ['CONTRACT.SUBSCRIPTION_NOT_K2', 'contractSubscriptionNotK2'],
    ['DEPARTMENT_TRANSFER.REVOCATION_NOT_DUE', 'transferRevocationNotDue'],
    ['DEPARTMENT_TRANSFER.NOTHING_TO_REVOKE', 'transferNothingToRevoke']
  ] as const)('maps %s to %s', (code, key) => {
    expect(getItError(failure(422, code)).key).toBe(key)
  })
  it('extracts details.revocationTaskId on LICENSE_ASSIGNMENT.OVERLAP', () => {
    const err = new AxiosError('overlap', undefined, { headers: new AxiosHeaders(), method: 'post' }, undefined, {
      status: 409,
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {
        error: {
          code: 'LICENSE_ASSIGNMENT.OVERLAP',
          requestId: 'trace-2',
          details: { revocationTaskId: 'rev-task-99' }
        }
      }
    })
    expect(getItError(err)).toMatchObject({
      key: 'conflict',
      code: 'LICENSE_ASSIGNMENT.OVERLAP',
      revocationTaskId: 'rev-task-99'
    })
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
