import { expect, it } from 'vitest'
import { getRequestTicketGetQueryKey } from '~/shared/api/generated/operations/request-tickets/request-ticket-get'
import { isApprovalRelatedKey } from './approvals-query-keys'

it('includes ticket details and assigned ticket items in the recovery after individual spending decisions', () => {
  expect(isApprovalRelatedKey(getRequestTicketGetQueryKey('ticket-1'))).toBe(true)
  expect(isApprovalRelatedKey(['request-ticket-queue', 'ticket-1', 'spend'])).toBe(true)
  expect(isApprovalRelatedKey(['/api/v1/vendors'])).toBe(false)
})
