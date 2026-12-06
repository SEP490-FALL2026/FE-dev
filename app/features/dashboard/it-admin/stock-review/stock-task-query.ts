import { queryOptions } from '@tanstack/react-query'
import type { StockIdleTaskListParams } from '~/shared/api/generated/model/stock-idle-tasks'
import {
  getStockIdleTaskListQueryKey,
  stockIdleTaskList
} from '~/shared/api/generated/operations/stock-idle-tasks/stock-idle-task-list'

/** The inventory task API exposes list filters and paging, with no read by ID. */
export function stockTaskQuery(id: string, filters: Pick<StockIdleTaskListParams, 'mine' | 'month'>) {
  return queryOptions({
    queryKey: [...getStockIdleTaskListQueryKey(), 'task', id, filters],
    retry: false,
    queryFn: async ({ signal }) => {
      let page = 1
      let totalPages = 1
      while (page <= totalPages) {
        const response = await stockIdleTaskList({ ...filters, page, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('Missing stock task page')
        const task = response.data.items.find((item) => item.id === id)
        if (task) return task
        totalPages = response.data.pagination.totalPages
        page++
      }
      return null
    }
  })
}
