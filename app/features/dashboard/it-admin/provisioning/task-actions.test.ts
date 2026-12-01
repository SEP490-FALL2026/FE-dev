import { expect, it } from 'vitest'
import type { TaskResponseDtoDataTask } from '~/shared/api/generated/model'
import { taskActions } from './task-actions'
const failed = {
  kind: 'GRANT',
  status: 'FAILED',
  channel: 'MANUAL',
  awaitingItAdmin: false,
  actingItAdmins: [{ id: 'it-1', fullName: 'Assigned IT', bySubstitute: false }],
  availableDecisions: ['RETRY'],
  plan: { provisioningType: 'K2' }
} as TaskResponseDtoDataTask
it('does not offer withdrawn-task cancellation without confirmed withdrawal context', () => {
  expect(taskActions(failed, 'it-1')).not.toContain('cancel')
})
it('offers only cancellation when the request withdrawal has been confirmed', () => {
  expect(taskActions(failed, 'it-1', true)).toEqual(['cancel'])
})
it('does not offer a claim before the server allows it', () => {
  expect(taskActions({ ...failed, kind: 'REVOKE', status: 'QUEUED', claimableNow: false }, 'it-1')).not.toContain(
    'claim'
  )
})
it('offers key revocation for an in-progress K4 task', () => {
  expect(
    taskActions(
      { ...failed, kind: 'REVOKE', status: 'IN_PROGRESS', plan: { ...failed.plan!, provisioningType: 'K4' } },
      'it-1'
    )
  ).toContain('revocation')
})
it('does not expose any write outside the current acting IT scope, including withdrawn-task cancellation', () => {
  expect(taskActions(failed, 'another-it')).toEqual([])
  expect(taskActions(failed, undefined, true)).toEqual([])
  expect(taskActions({ ...failed, awaitingItAdmin: true, actingItAdmins: [] }, 'it-1', true)).toEqual([])
})
it('allows a Super Admin-appointed substitute to act', () => {
  expect(
    taskActions(
      { ...failed, actingItAdmins: [{ id: 'substitute', fullName: 'Substitute', bySubstitute: true }] },
      'substitute'
    )
  ).toEqual(['retry'])
})
it('allows an assigned IT to execute their own entitlement without inventing a second-IT requirement', () => {
  expect(taskActions({ ...failed, beneficiary: { ...failed.beneficiary!, employeeId: 'it-1' } }, 'it-1')).toEqual([
    'retry'
  ])
})
