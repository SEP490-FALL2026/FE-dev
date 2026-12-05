import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { FinanceTabKey } from '../enums'
import { FinanceButton, FinancePage } from '../shared/components/finance-ui'
import { lastClosedStockMonth } from './stock-format'
import { StockReviewPanel } from './stock-review-panel'
import { StockTasksPanel } from './stock-tasks-panel'
import { StockLotDetail } from './stock-lot-detail'

const subjectRoute = /^(task|lot):([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i

export function FinanceStockView({
  itemId,
  onSelectTab
}: {
  itemId?: string
  onSelectTab: (tab: FinanceTabKey, params?: Record<string, string>) => void
}) {
  const { t } = useTranslation('financeReview')
  const latestMonth = lastClosedStockMonth(new Date())
  const [month, setMonth] = useState(latestMonth)
  const route = itemId?.match(subjectRoute)
  const taskId = route?.[1] === 'task' ? route[2] : undefined
  const showTasks = itemId === 'tasks' || Boolean(taskId)
  const showReviews = () => onSelectTab('stock-review')
  const showTaskList = () => onSelectTab('stock-review', { id: 'tasks' })
  const openTask = (id: string) => onSelectTab('stock-review', { id: `task:${id}` })
  const openSubject = (subject: { kind: 'SUBSCRIPTION' | 'LICENSE_LOT'; id: string }) => {
    if (subject.kind === 'SUBSCRIPTION') onSelectTab('saas-cost', { id: `subscription:${subject.id}` })
    else onSelectTab('stock-review', { id: `lot:${subject.id}` })
  }

  if (route?.[1] === 'lot') return <StockLotDetail id={route[2]} onBack={showReviews} />

  return (
    <FinancePage title={t('stock.title')}>
      {!taskId && (
        <div className='flex flex-wrap gap-2'>
          <FinanceButton variant='ghost' aria-pressed={!showTasks} onClick={showReviews}>
            {t('stock.reviewTab')}
          </FinanceButton>
          <FinanceButton variant='ghost' aria-pressed={showTasks} onClick={showTaskList}>
            {t('stock.tasksTab')}
          </FinanceButton>
        </div>
      )}
      {showTasks ? (
        <StockTasksPanel taskId={taskId} onBack={showTaskList} onOpenTask={openTask} onOpenSubject={openSubject} />
      ) : (
        <StockReviewPanel
          month={month}
          latestMonth={latestMonth}
          onMonthChange={setMonth}
          onOpenTask={openTask}
          onOpenSubject={openSubject}
        />
      )}
    </FinancePage>
  )
}
