import { useState } from 'react'
import { queryOptions, type UseQueryResult } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { UsageOverviewPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/usage-overview'
import {
  getUsageOverviewListQueryKey,
  usageOverviewList
} from '~/shared/api/generated/operations/usage-overview/usage-overview-list'
import { useItFormat } from '../../shared/hooks/use-it-format'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { buildDepartmentUsageSeries } from './it-usage-chart-data'

const colors = [1, 2, 3, 4, 5, 6].map((slot) => `var(--theme-chart-${slot})`)
const params = { granularity: 'WEEK', groupBy: 'DEPARTMENT', pageSize: 100 } as const
const legendButton =
  'inline-flex min-h-11 min-w-11 max-w-full items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-surface-subtle aria-pressed:bg-primary-soft aria-pressed:text-primary-ink md:min-h-9'

export const departmentUsageQuery = queryOptions({
  queryKey: [...getUsageOverviewListQueryKey(params), 'complete-series'],
  queryFn: async ({ signal }) => {
    const items: UsageOverviewPageResponseDtoDataItemsItem[] = []
    let totalPages = 1
    for (let page = 1; page <= totalPages; page++) {
      const response = await usageOverviewList({ ...params, page }, undefined, signal)
      if (!response.data) throw new Error('Missing usage overview page')
      items.push(...response.data.items)
      totalPages = response.data.pagination.totalPages ?? 1
    }
    return items
  }
})

export function ItUsageChart({ query }: { query: UseQueryResult<UsageOverviewPageResponseDtoDataItemsItem[]> }) {
  const { t: translate } = useTranslation('itDepartmentWork')
  const { formatDate, formatNumber } = useItFormat()
  const [focused, setFocused] = useState<string | null>(null)
  const data = buildDepartmentUsageSeries(query.data ?? [])
  const selected = data.departments.find((department) => department.id === focused)
  const visible = selected ? [selected] : data.departments
  const missing = query.data?.some(
    (item) => (!selected || item.department?.id === selected.id) && item.status !== 'HAS_DATA'
  )
  return (
    <section className='min-w-0 space-y-4 rounded-lg border border-border/80 bg-surface p-4 sm:p-5'>
      <header className='space-y-1'>
        <h2 className='text-base font-semibold'>{translate('usage.trendTitle')}</h2>
        <p className='text-sm text-muted-foreground'>{translate('usage.trendHint')}</p>
      </header>
      <ItQueryState query={query}>
        {data.points.length && data.departments.length ? (
          <>
            <div role='group' className='flex flex-wrap gap-1' aria-label={translate('usage.trendLegend')}>
              <button type='button' className={legendButton} aria-pressed={!selected} onClick={() => setFocused(null)}>
                {translate('usage.trendAll')}
              </button>
              {data.departments.map((department, index) => (
                <button
                  key={department.id}
                  type='button'
                  className={legendButton}
                  aria-pressed={selected?.id === department.id}
                  onClick={() => setFocused(selected?.id === department.id ? null : department.id)}
                >
                  <span
                    aria-hidden
                    className='size-2 shrink-0 rounded-full'
                    style={{ backgroundColor: colors[index % colors.length] }}
                  />
                  <span className='truncate' title={department.name}>
                    {department.name}
                  </span>
                </button>
              ))}
            </div>
            <div className='h-56 w-full text-xs tabular-nums md:h-64' aria-hidden='true'>
              <ResponsiveContainer width='100%' height='100%'>
                <LineChart
                  accessibilityLayer={false}
                  data={data.points}
                  margin={{ top: 12, right: 20, left: 0, bottom: 4 }}
                >
                  <CartesianGrid stroke='var(--theme-border)' strokeDasharray='3 3' vertical={false} />
                  <XAxis
                    dataKey='start'
                    tickFormatter={formatDate}
                    minTickGap={20}
                    tick={{ fill: 'var(--theme-muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--theme-muted-foreground)' }}
                    allowDecimals={false}
                    domain={[0, 7]}
                    width={32}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)',
                      borderRadius: 8
                    }}
                    itemStyle={{ color: 'var(--theme-foreground)' }}
                    labelFormatter={(value) => formatDate(String(value))}
                  />
                  {data.departments.map((department, index) => (
                    <Line
                      key={department.id}
                      hide={!!selected && selected.id !== department.id}
                      isAnimationActive={false}
                      dataKey={department.id}
                      name={department.name}
                      type='monotone'
                      stroke={colors[index % colors.length]}
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      connectNulls={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
            {missing && <p className='text-sm text-muted-foreground'>{translate('usage.trendMissing')}</p>}
            <details className='text-sm'>
              <summary className='min-h-11 cursor-pointer py-3 font-medium text-primary-ink'>
                {translate('usage.trendTable')}
              </summary>
              <div className='mt-3 overflow-x-auto'>
                <table className='w-full text-right text-sm'>
                  <thead>
                    <tr>
                      <th className='p-2'>{translate('usage.trendWeek')}</th>
                      {visible.map((department) => (
                        <th className='p-2' key={department.id}>
                          {department.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.points.map((point) => (
                      <tr key={point.start} className='border-t border-border'>
                        <th className='p-2 font-mono font-normal tabular-nums'>{formatDate(point.start)}</th>
                        {visible.map((department) => {
                          const days = point[department.id]
                          return (
                            <td className='p-2 font-mono tabular-nums' key={department.id}>
                              {typeof days === 'number' ? formatNumber(days) : translate('usage.NO_DATA')}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
    </section>
  )
}
