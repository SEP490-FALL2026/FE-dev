import { describe, expect, it } from 'vitest'
import { nextTicketItem } from './use-pending-spend-items'

type Item = Parameters<typeof nextTicketItem>[0][number]
const item = (requestId: string, ticketId: string, position: number) =>
  ({ requestId, ticketRef: { id: ticketId, position, itemCount: 4 } }) as Item

describe('next pending software', () => {
  const items = [item('four', 'ticket', 4), item('other', 'other-ticket', 2), item('two', 'ticket', 2)]
  it('chooses the next item of the same ticket in position order', () => {
    expect(nextTicketItem(items, 'one', 'ticket', 1)?.requestId).toBe('two')
    expect(nextTicketItem(items, 'two', 'ticket', 2)?.requestId).toBe('four')
  })
  it('wraps to an earlier pending item and returns nothing when the ticket is complete', () => {
    expect(nextTicketItem(items, 'four', 'ticket', 4)?.requestId).toBe('two')
    expect(nextTicketItem([item('other', 'other-ticket', 1)], 'four', 'ticket', 4)).toBeUndefined()
  })
})
