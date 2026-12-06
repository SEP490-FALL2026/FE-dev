import { useTranslation } from 'react-i18next'
import type { MyRequestsPageResponseDtoDataPagination } from '~/shared/api/generated/model/me/myRequestsPageResponseDtoDataPagination'
import { EmployeeButton } from '../../shared/components/employee-api-ui'
import { EmployeeSelect } from '../../shared/components/employee-select'

export const REQUEST_PAGE_SIZES = [10, 20, 50] as const

export function EmployeeRequestPagination({
  pagination,
  busy,
  onPage,
  onPageSize
}: {
  pagination?: MyRequestsPageResponseDtoDataPagination
  busy: boolean
  onPage: (page: number) => void
  onPageSize: (size: number) => void
}) {
  const { t: translate } = useTranslation('employee')
  if (!pagination) return null
  const { page, pageSize, totalItems } = pagination
  const totalPages = Math.max(1, pagination.totalPages)
  const pages = [...new Set([1, page - 1, page, page + 1, totalPages])]
    .filter((value) => value > 0 && value <= totalPages)
    .sort((a, b) => a - b)
  return (
    <nav
      aria-label={translate('pagination')}
      aria-busy={busy}
      className='flex min-w-0 flex-wrap items-center justify-between gap-4 border-t border-border/60 pt-4'
    >
      <div className='space-y-1 text-sm text-muted-foreground'>
        <p className='tabular-nums'>
          {translate('requestPaging.range', {
            count: pagination.totalItems,
            from: totalItems ? Math.min((page - 1) * pageSize + 1, totalItems) : 0,
            to: Math.min(page * pageSize, totalItems),
            total: totalItems
          })}
        </p>
        <p className='text-xs tabular-nums'>{translate('page', { page, total: totalPages })}</p>
      </div>
      <div className='w-60 max-w-full'>
        <EmployeeSelect
          aria-label={translate('requestPaging.pageSize')}
          placeholder={translate('requestPaging.pageSize')}
          value={String(pageSize)}
          disabled={busy}
          clearable={false}
          options={REQUEST_PAGE_SIZES.map((size) => ({
            value: String(size),
            label: translate('requestPaging.perPage', { count: size })
          }))}
          onChange={(value) => onPageSize(Number(value))}
        />
      </div>
      <div className='flex max-w-full flex-wrap items-center gap-2 [&_[aria-current=page]]:border-primary/40 [&_[aria-current=page]]:bg-primary-soft [&_[aria-current=page]]:text-primary-ink [&_[aria-current=page]]:opacity-100'>
        <EmployeeButton disabled={busy || page <= 1} onClick={() => onPage(page - 1)}>
          {translate('previous')}
        </EmployeeButton>
        {pages.map((value, index) => (
          <span key={value} className='inline-flex items-center gap-2'>
            {index > 0 && value > pages[index - 1] + 1 && (
              <span aria-hidden className='text-muted-foreground'>
                …
              </span>
            )}
            <EmployeeButton
              disabled={busy || value === page}
              aria-current={value === page ? 'page' : undefined}
              aria-label={translate('requestPaging.goTo', { page: value })}
              onClick={() => onPage(value)}
            >
              {value}
            </EmployeeButton>
          </span>
        ))}
        <EmployeeButton disabled={busy || page >= totalPages} onClick={() => onPage(page + 1)}>
          {translate('next')}
        </EmployeeButton>
      </div>
    </nav>
  )
}
