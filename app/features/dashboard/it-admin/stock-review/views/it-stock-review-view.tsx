import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { Warehouse } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { StockIdleTaskListMine } from '~/shared/api/generated/model/stock-idle-tasks/stockIdleTaskListMine'
import { ItPageHeader, ItSegmented } from '../../shared/components/it-page-header'
import { StockIdleTasks } from '../components/stock-idle-tasks'
import { StockMonthlyReview } from '../components/stock-monthly-review'
import { StockTaskState } from '../enums/stock-task-state'
import { isEndedStockMonth, latestEndedStockMonth, stockMonthOptions } from '../stock-period'

export function ItStockReviewView() {
  const { t: translate } = useTranslation('itStock')
  const [params, setParams] = useSearchParams()
  const latest = latestEndedStockMonth()
  const months = useMemo(() => stockMonthOptions(latest), [latest])
  const view = params.get('stockView') === 'tasks' ? 'tasks' : 'review'
  const reviewMonth = params.get('reviewMonth')
  const taskMonth = params.get('taskMonth')
  const taskState = params.get('taskState')
  const stockTask = params.get('stockTask')
  const requestedPage = Number(params.get('page'))
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 1 ? requestedPage : 1

  function update(values: Record<string, string | undefined>) {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      next.set('tab', 'stock-review')
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    })
  }

  return (
    <section className='min-w-0 space-y-5'>
      <ItPageHeader icon={Warehouse} title={translate('title')}>
        <ItSegmented
          label={translate('title')}
          value={view}
          items={[
            { key: 'review', label: translate('review') },
            { key: 'tasks', label: translate('tasks') }
          ]}
          onChange={(next) => {
            if (next !== view)
              update({ stockView: next === 'tasks' ? next : undefined, stockTask: undefined, page: undefined })
          }}
        />
      </ItPageHeader>
      {view === 'review' ? (
        <StockMonthlyReview
          month={isEndedStockMonth(reviewMonth, latest) ? reviewMonth : latest}
          page={page}
          monthOptions={months}
          onChangeMonth={(month) => update({ reviewMonth: month, page: undefined })}
          onChangePage={(next) => update({ page: String(next) })}
          onOpenTask={(id) =>
            update({
              stockView: 'tasks',
              stockTask: id,
              taskMine: StockIdleTaskListMine.false,
              taskMonth: undefined,
              taskState: undefined,
              page: undefined
            })
          }
        />
      ) : (
        <StockIdleTasks
          page={page}
          monthOptions={months}
          selectedId={stockTask || undefined}
          filters={{
            state:
              taskState === 'all'
                ? undefined
                : taskState === StockTaskState.DONE
                  ? StockTaskState.DONE
                  : StockTaskState.OPEN,
            month: isEndedStockMonth(taskMonth, latest) ? taskMonth : undefined,
            mine:
              params.get('taskMine') === StockIdleTaskListMine.false
                ? StockIdleTaskListMine.false
                : StockIdleTaskListMine.true
          }}
          onChangeFilters={(filters) => {
            const values: Record<string, string | undefined> = { page: undefined }
            if ('state' in filters) values.taskState = filters.state ?? 'all'
            if ('month' in filters) values.taskMonth = filters.month
            if ('mine' in filters) values.taskMine = filters.mine
            update(values)
          }}
          onChangePage={(next) => update({ page: String(next) })}
          onClearSelected={() => update({ stockTask: undefined })}
        />
      )}
    </section>
  )
}
