import { AxiosError, AxiosHeaders } from 'axios'
import { expect, it } from 'vitest'
import { getItError } from './hooks/it-errors'

function failure(code: string, details?: { problem: string }) {
  return new AxiosError('raw BE text', undefined, { headers: new AxiosHeaders(), method: 'post' }, undefined, {
    status: 422,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { error: { code, details } }
  })
}
it.each([
  ['DEVICE.STALE', 'deviceStale'],
  ['DEVICE.AWAITING_RETURN', 'deviceAwaitingReturn'],
  ['DEVICE.NOT_USABLE', 'deviceNotUsable'],
  ['DEVICE.SERIAL_TAKEN', 'deviceSerialTaken'],
  ['DEVICE.HOLDER_UNPLACED', 'deviceHolderUnplaced'],
  ['DEVICE.INITIALIZATION_CLOSED', 'deviceInitializationClosed'],
  ['DEVICE.VOID_REFUSED', 'deviceVoidRefused'],
  ['DEVICE.REPLACEMENT_NOT_IN_STOCK', 'deviceReplacementNotInStock'],
  ['DEVICE.SAME_DEVICE', 'deviceSameDevice'],
  ['DEVICE_ACTIVATION.LOT_FULL', 'activationLotFull'],
  ['DEVICE_ACTIVATION.KEY_WITHDRAWN', 'activationKeyWithdrawn'],
  ['DEVICE_ACTIVATION.NOT_MOVABLE', 'activationNotMovable'],
  ['DEVICE_ACTIVATION.ALREADY_ON_DEVICE', 'activationAlreadyOnDevice'],
  ['DEVICE_ACTIVATION.KEY_NOT_ALLOWED', 'activationKeyNotAllowed'],
  ['DEVICE_ACTIVATION.KEY_REQUIRED', 'activationKeyRequired'],
  ['DEVICE_ACTIVATION.PLAN_NOT_DEVICE_BOUND', 'activationPlanNotDeviceBound'],
  ['LICENSE_KEY.STALE', 'licenseKeyStale'],
  ['LICENSE_KEY.MAX_ACTIVATIONS_NOT_RAISED', 'licenseKeyCapNotRaised'],
  ['PLAN.KEY_BINDING_NOT_APPLICABLE', 'planKeyBindingInvalid'],
  ['PLAN.REFERENCE_COMMITMENT_NOT_APPLICABLE', 'planReferenceCommitmentInvalid']
])('maps %s to actionable feedback', (code, key) => {
  expect(getItError(failure(code)).key).toBe(key)
})
it.each([
  ['TOO_MANY', 'evidenceTooMany'],
  ['DUPLICATE', 'evidenceDuplicate'],
  ['NOT_FOUND', 'evidenceNotFound'],
  ['PURPOSE_MISMATCH', 'evidencePurpose'],
  ['ALREADY_ATTACHED', 'evidenceAttached'],
  ['NOT_READY_TO_ATTACH', 'evidenceNotReady']
])('explains evidence problem %s without identifying an unspecified file', (problem, key) => {
  const result = getItError(failure('PROVISIONING_TASK.EVIDENCE_FILE_INVALID', { problem }))
  expect(result.key).toBe(key)
  expect(result.code).toBe('PROVISIONING_TASK.EVIDENCE_FILE_INVALID')
  expect(result).not.toHaveProperty('documentId')
})
