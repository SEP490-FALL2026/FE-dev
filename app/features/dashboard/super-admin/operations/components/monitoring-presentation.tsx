import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AdminPagination, type AdminPage } from '../../shared/components/admin-pagination'

export function MonitoringPanel({
  title,
  pagination,
  onPageChange,
  disabled,
  children
}: {
  title: string
  pagination?: AdminPage
  onPageChange: (page: number) => void
  disabled: boolean
  children: ReactNode
}) {
  const { t: translate } = useTranslation('admin')
  return (
    <section className='monitoring-panel min-w-0 rounded-lg border border-border bg-surface'>
      <div className='flex flex-wrap items-baseline justify-between gap-2 px-4 py-4 sm:px-5'>
        <h2 className='text-base font-semibold'>{title}</h2>
        {pagination && (
          <span className='text-sm text-muted-foreground tabular-nums'>
            {translate('operations.recordCount', { count: pagination.totalItems })}
          </span>
        )}
      </div>
      {children}
      {pagination && pagination.totalPages > 1 && (
        <div className='border-t border-border px-4 sm:px-5'>
          <AdminPagination pagination={pagination} onPageChange={onPageChange} disabled={disabled} />
        </div>
      )}
    </section>
  )
}
