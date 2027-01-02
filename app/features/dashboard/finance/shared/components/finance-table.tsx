import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FinanceEmpty } from './finance-ui'

export interface FinanceColumn<Item> {
  key: string
  label: string
  render: (item: Item) => ReactNode
  numeric?: boolean
  /** Short figures such as a year or a count read straighter centered than against the far edge. */
  align?: 'center'
  /** Cột thao tác: không cắt nội dung, ghim sát mép phải khi bảng cuộn ngang. */
  actions?: boolean
  /** Lớp độ rộng Tailwind cho cột (ví dụ `w-20`, `w-1/2`). */
  width?: string
}

function alignClass(column: { numeric?: boolean; actions?: boolean; align?: 'center' }) {
  if (column.align === 'center') return 'text-center'
  return column.numeric || column.actions ? 'text-right' : 'text-left'
}

function cellClass(column: { numeric?: boolean; actions?: boolean; align?: 'center' }) {
  if (column.align === 'center') return 'text-center font-mono tabular-nums'
  if (column.actions) {
    return 'sticky right-0 bg-surface text-right whitespace-nowrap transition-colors duration-150 group-hover:bg-surface-subtle'
  }
  return column.numeric ? 'text-right font-mono tabular-nums whitespace-nowrap' : 'text-left'
}

/** Long text wraps over two lines and is cut at 12rem wide; the full text stays reachable as a tooltip. */
function CellContent({ numeric, children }: { numeric?: boolean; children: ReactNode }) {
  if (numeric) return <div>{children}</div>
  if (typeof children !== 'string' && typeof children !== 'number')
    return <div className='max-w-80 [overflow-wrap:anywhere]'>{children}</div>
  return (
    <div className='line-clamp-2 max-w-48 [overflow-wrap:anywhere]' title={String(children)}>
      {children}
    </div>
  )
}

const openButtonFocus = 'focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none'

export function FinanceTable<Item>({
  items,
  columns,
  rowKey,
  onOpen,
  layout = 'responsive'
}: {
  items: Item[]
  columns: FinanceColumn<Item>[]
  rowKey: (item: Item) => string
  onOpen?: (item: Item) => void
  layout?: 'responsive' | 'wide-table' | 'cards'
}) {
  const { t: translate } = useTranslation('finance')
  if (!items.length) return <FinanceEmpty />
  const wideTable = layout === 'wide-table'
  const content = (
    <>
      <div className={`space-y-3 ${wideTable ? '@min-[48rem]:hidden' : layout === 'responsive' ? 'md:hidden' : ''}`}>
        {items.map((item) => (
          <article
            key={rowKey(item)}
            className='space-y-3 rounded-xl border border-border/70 bg-surface p-4 shadow-[0_1px_2px_0_rgba(0,0,0,0.04)]'
          >
            <dl className={layout === 'cards' ? 'grid gap-3 lg:grid-cols-2 lg:gap-x-8' : 'space-y-2'}>
              {columns.map((column) => (
                <div
                  key={column.key}
                  className='grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-start gap-3 text-sm'
                >
                  <dt className='min-w-0 text-muted-foreground [overflow-wrap:anywhere]'>{column.label}</dt>
                  <dd
                    className={`min-w-0 text-right [overflow-wrap:anywhere] ${column.numeric ? 'font-mono tabular-nums' : ''}`}
                  >
                    {column.render(item)}
                  </dd>
                </div>
              ))}
            </dl>
            {onOpen && (
              <button
                type='button'
                className={`inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-md border border-border px-3 text-sm font-medium transition-colors duration-150 hover:border-primary/40 hover:bg-surface-subtle active:border-primary/50 active:bg-primary-soft active:text-primary-ink ${openButtonFocus}`}
                onClick={() => onOpen(item)}
              >
                {translate('open')}
                <ChevronRight aria-hidden className='size-4' strokeWidth={1.5} />
              </button>
            )}
          </article>
        ))}
      </div>
      {layout !== 'cards' && (
        <div
          className={`hidden overflow-x-auto rounded-xl border border-border/70 bg-surface shadow-[0_1px_3px_0_rgba(0,0,0,0.05),0_1px_2px_-1px_rgba(0,0,0,0.05)] ${wideTable ? '@min-[48rem]:block' : 'md:block'}`}
        >
          <table className='w-full text-sm'>
            <thead className='border-b border-border/70 bg-surface-subtle/60'>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope='col'
                    className={`px-3 py-2.5 align-bottom text-[11px] leading-snug font-semibold tracking-wider text-muted-foreground uppercase ${alignClass(column)} ${column.actions ? 'sticky right-0 z-10 bg-surface-subtle' : ''} ${column.width ?? ''}`}
                  >
                    {column.label}
                  </th>
                ))}
                {onOpen && (
                  <th scope='col' className='sticky right-0 z-10 bg-surface-subtle px-4 py-2.5 text-right'>
                    <span className='sr-only'>{translate('actions')}</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className='divide-y divide-border/40'>
              {items.map((item) => (
                <tr
                  key={rowKey(item)}
                  className={`group transition-colors duration-150 hover:bg-surface-subtle/60 ${onOpen ? 'cursor-pointer' : ''}`}
                  onClick={
                    onOpen
                      ? (event) => {
                          if (
                            event.target instanceof Element &&
                            event.target.closest('input, label, button, a, select, textarea, summary, [role="button"]')
                          )
                            return
                          onOpen(item)
                        }
                      : undefined
                  }
                >
                  {columns.map((column) => (
                    <td key={column.key} className={`px-3 py-3 align-middle ${cellClass(column)}`}>
                      {column.actions ? (
                        column.render(item)
                      ) : (
                        <CellContent numeric={column.numeric}>{column.render(item)}</CellContent>
                      )}
                    </td>
                  ))}
                  {onOpen && (
                    <td className='sticky right-0 bg-surface px-4 py-2 text-right transition-colors duration-150 group-hover:bg-surface-subtle'>
                      <button
                        type='button'
                        className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-primary-ink transition-colors duration-150 hover:bg-primary-soft active:bg-primary-soft ${openButtonFocus}`}
                        onClick={(event) => {
                          event.stopPropagation()
                          onOpen(item)
                        }}
                      >
                        {translate('open')}
                        <ChevronRight aria-hidden className='size-4' strokeWidth={1.5} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
  return wideTable ? <div className='@container'>{content}</div> : content
}
