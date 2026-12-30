import { ArrowUpRight, BellRing, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useCallback, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { AnchoredPopover } from '~/shared/ui/anchored-popover'

export type WorkAlertItem = {
  id: string
  title: string
  detail: string
  dueOn?: string | null
  urgency?: 'overdue' | 'dueToday'
  open: () => void
}

export type WorkAlertGroup = {
  key:
    | 'overdueInvoices'
    | 'invoices'
    | 'discrepancies'
    | 'proposals'
    | 'issueVersions'
    | 'reviseVersions'
    | 'transfers'
    | 'spendRequests'
    | 'reviewVersions'
  items: WorkAlertItem[]
  total?: number
  page: number
  totalPages?: number
  pending: boolean
  fetching: boolean
  failed: boolean
  retry: () => void
  setPage: (page: number) => void
}

const controlClass =
  'grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-surface-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40'

export function WorkAlertPopover({ groups }: { groups: WorkAlertGroup[] }) {
  const { t } = useTranslation('dashboard')
  const { formatDate, formatNumber } = useWorkspaceFormat()
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  const close = useCallback(() => setOpen(false), [])
  const count = groups.reduce((total, group) => total + (group.total ?? 0), 0)
  const complete = groups.every((group) => group.total !== undefined && !group.failed)
  const hasUrgent = groups.some(
    (group) =>
      (group.key === 'overdueInvoices' && (group.total ?? 0) > 0) ||
      group.items.some((item) => item.urgency !== undefined)
  )
  const visibleGroups = groups.filter((group) => group.total !== 0 || group.failed || group.page > 1)

  return (
    <>
      <button
        ref={trigger}
        type='button'
        aria-label={complete ? t('workAlerts.countLabel', { count }) : t('workAlerts.title')}
        aria-haspopup='dialog'
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        className={`fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 grid size-12 place-items-center rounded-full border shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:right-6 sm:size-14 ${
          hasUrgent
            ? 'border-danger/30 bg-danger text-white hover:bg-danger/90'
            : 'border-primary/20 bg-primary text-primary-foreground hover:bg-primary/90'
        }`}
      >
        <BellRing aria-hidden className='size-5' strokeWidth={1.7} />
        {count > 0 && (
          <span
            aria-hidden
            className='absolute -top-1 -right-1 grid min-h-5 min-w-5 place-items-center rounded-full border border-border bg-surface px-1 font-mono text-xs font-semibold text-foreground tabular-nums'
          >
            {count > 99 ? t('workAlerts.countOverflow') : formatNumber(count)}
          </span>
        )}
      </button>
      {open && (
        <AnchoredPopover anchor={trigger} id={id} labelId={`${id}-title`} onClose={close} placement='above'>
          <header className='flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-2'>
            <h2 id={`${id}-title`} className='text-base font-semibold'>
              {t('workAlerts.title')}
            </h2>
            <button
              type='button'
              className={controlClass}
              aria-label={t('workAlerts.close')}
              onClick={() => {
                close()
                trigger.current?.focus()
              }}
            >
              <X aria-hidden className='size-5' strokeWidth={1.5} />
            </button>
          </header>
          <div className='min-h-0 overflow-y-auto overscroll-contain'>
            {!visibleGroups.length && (
              <p className='px-4 py-6 text-sm text-muted-foreground' role='status'>
                {t('workAlerts.empty')}
              </p>
            )}
            {visibleGroups.map((group) => (
              <section key={group.key} className='border-b border-border last:border-b-0' aria-busy={group.fetching}>
                <h3 className='flex items-center justify-between gap-3 bg-surface-subtle px-4 py-2 text-sm font-medium'>
                  {t(`workAlerts.groups.${group.key}`)}
                  {group.total !== undefined && (
                    <span className='font-mono tabular-nums'>{formatNumber(group.total)}</span>
                  )}
                </h3>
                {group.failed ? (
                  <div className='flex items-center justify-between gap-3 px-4 py-2 text-sm'>
                    <span role='alert'>{t('workAlerts.failed')}</span>
                    <button
                      type='button'
                      className='min-h-11 shrink-0 text-primary-ink underline'
                      onClick={group.retry}
                    >
                      {t('workAlerts.retry')}
                    </button>
                  </div>
                ) : group.pending ? (
                  <p className='px-4 py-3 text-sm text-muted-foreground' role='status'>
                    {t('workAlerts.loading')}
                  </p>
                ) : (
                  <ul className='divide-y divide-border/60'>
                    {group.items.map((item) => (
                      <li key={item.id}>
                        <button
                          type='button'
                          className='flex min-h-14 w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-surface-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary'
                          onClick={() => {
                            close()
                            item.open()
                          }}
                        >
                          <span className='min-w-0 flex-1 space-y-0.5'>
                            <span className='block truncate text-sm font-medium' title={item.title}>
                              {item.title}
                            </span>
                            <span className='block break-words text-xs text-muted-foreground'>
                              {item.detail}
                              {item.dueOn && <span> · {t('workAlerts.dueOn', { date: formatDate(item.dueOn) })}</span>}
                            </span>
                            {item.urgency && (
                              <span
                                className={`block text-xs font-medium ${item.urgency === 'overdue' ? 'text-danger-ink' : 'text-warning-ink'}`}
                              >
                                {t(`workAlerts.${item.urgency}`)}
                              </span>
                            )}
                          </span>
                          <ArrowUpRight
                            aria-hidden
                            className='mt-0.5 size-4 shrink-0 text-muted-foreground'
                            strokeWidth={1.5}
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {(group.page > 1 || (group.totalPages ?? 0) > 1) && (
                  <nav
                    className='flex items-center justify-end gap-1 px-3'
                    aria-label={t(`workAlerts.groups.${group.key}`)}
                  >
                    <button
                      type='button'
                      className={controlClass}
                      aria-label={t('workAlerts.previous')}
                      disabled={group.page <= 1 || group.fetching}
                      onClick={() => group.setPage(group.page - 1)}
                    >
                      <ChevronLeft aria-hidden className='size-4' strokeWidth={1.5} />
                    </button>
                    <span className='font-mono text-xs tabular-nums'>{formatNumber(group.page)}</span>
                    <button
                      type='button'
                      className={controlClass}
                      aria-label={t('workAlerts.next')}
                      disabled={group.fetching || group.page >= (group.totalPages ?? 0)}
                      onClick={() => group.setPage(group.page + 1)}
                    >
                      <ChevronRight aria-hidden className='size-4' strokeWidth={1.5} />
                    </button>
                  </nav>
                )}
              </section>
            ))}
          </div>
        </AnchoredPopover>
      )}
    </>
  )
}
