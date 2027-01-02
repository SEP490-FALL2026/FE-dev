import { useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { AnchoredPopover } from '~/shared/ui/anchored-popover'
import { monitoringGroups, type MonitoringView } from '../monitoring-views'

export function MonitoringPicker({
  value,
  onChange
}: {
  value: MonitoringView
  onChange: (view: MonitoringView) => void
}) {
  const { t: translate } = useTranslation('admin')
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const labelId = useId()
  const panelId = useId()

  return (
    <>
      <button
        ref={anchor}
        type='button'
        aria-haspopup='dialog'
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(!open)}
        className='flex w-full max-w-full items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-2 text-left hover:border-primary/50 aria-expanded:border-primary sm:w-80'
      >
        <span className='min-w-0'>
          <span id={labelId} className='block text-xs text-muted-foreground'>
            {translate('oversight.choose')}
          </span>
          <span className='block text-sm font-semibold leading-5 [overflow-wrap:anywhere]'>
            {translate(`oversight.${value}`)}
          </span>
        </span>
        <ChevronDown
          aria-hidden
          strokeWidth={1.5}
          className={`size-4 shrink-0 text-muted-foreground ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <AnchoredPopover anchor={anchor} id={panelId} labelId={labelId} onClose={() => setOpen(false)}>
          <div className='grid min-h-0 gap-4 overflow-y-auto overscroll-contain p-3 sm:grid-cols-2'>
            {monitoringGroups.map((group) => (
              <div key={group.key} role='group' aria-labelledby={`${panelId}-${group.key}`} className='min-w-0'>
                <p id={`${panelId}-${group.key}`} className='px-3 py-2 text-xs font-semibold text-muted-foreground'>
                  {translate(`operations.groups.${group.key}`)}
                </p>
                {group.views.map((view) => (
                  <button
                    type='button'
                    key={view}
                    aria-pressed={view === value}
                    onClick={() => {
                      if (view !== value) onChange(view)
                      setOpen(false)
                      anchor.current?.focus()
                    }}
                    className='flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary aria-pressed:bg-primary-soft aria-pressed:font-medium aria-pressed:text-primary-ink md:min-h-10'
                  >
                    {translate(`oversight.${view}`)}
                    {view === value && <Check aria-hidden strokeWidth={1.5} className='size-4 shrink-0' />}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </AnchoredPopover>
      )}
    </>
  )
}
