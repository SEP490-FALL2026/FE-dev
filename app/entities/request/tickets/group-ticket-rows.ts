import type { MyRequestsPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/me'

/** Keep the first occurrence of a group in queue order; display its visible items together in ticket order. */
export function groupTicketRows<T extends { ticketRef?: MyRequestsPageResponseDtoDataItemsItem['ticketRef'] }>(
  rows: readonly T[]
): T[] {
  const groups = new Map<string, T[]>()
  const order: (T | string)[] = []
  for (const row of rows) {
    const id = row.ticketRef?.id
    if (!id) order.push(row)
    else {
      if (!groups.has(id)) {
        groups.set(id, [])
        order.push(id)
      }
      groups.get(id)?.push(row)
    }
  }
  return order.flatMap((item) =>
    typeof item === 'string'
      ? [...(groups.get(item) ?? [])].sort((a, b) => (a.ticketRef?.position ?? 0) - (b.ticketRef?.position ?? 0))
      : [item]
  )
}
