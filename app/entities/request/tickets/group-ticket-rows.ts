import type { MyRequestsPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/me'

/** Group only rows with the same ticket and context; preserve the first row's position. */
export function collectTicketRows<T extends { ticketRef?: MyRequestsPageResponseDtoDataItemsItem['ticketRef'] }>(
  rows: readonly T[],
  context: (row: T) => string = () => ''
): T[][] {
  const groups: T[][] = []
  const byKey = new Map<string, T[]>()
  for (const row of rows) {
    const key = row.ticketRef ? JSON.stringify([row.ticketRef.id, context(row)]) : null
    const existing = key ? byKey.get(key) : undefined
    if (existing) existing.push(row)
    else {
      const group = [row]
      groups.push(group)
      if (key) byKey.set(key, group)
    }
  }
  return groups.map((group) => group.sort((a, b) => (a.ticketRef?.position ?? 0) - (b.ticketRef?.position ?? 0)))
}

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
