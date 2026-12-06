import { useId, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { ModalLayerDepth, useModalLayer } from '~/shared/ui/use-modal-layer'

export function ItDetailDialog({
  title,
  onClose,
  returnFocusRef,
  children
}: {
  title: string
  onClose: () => void
  returnFocusRef?: RefObject<HTMLElement | null>
  children: ReactNode
}) {
  const { t } = useTranslation('admin')
  const titleId = useId()
  const layer = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const depth = useModalLayer(layer, true, returnFocusRef)
  if (typeof document === 'undefined') return null
  return createPortal(
    <ModalLayerDepth value={depth + 1}>
      <div ref={layer} className='fixed inset-0 z-50 flex justify-end bg-foreground/40'>
        <div
          ref={panel}
          role='dialog'
          aria-modal='true'
          aria-labelledby={titleId}
          tabIndex={-1}
          className='flex max-h-dvh w-full flex-col border border-border bg-surface shadow-xl outline-none md:max-w-[640px]'
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation()
              onClose()
            }
            if (event.key !== 'Tab') return
            event.stopPropagation()
            const controls = panel.current?.querySelectorAll<HTMLElement>(
              'button:not([disabled]),input:not([disabled]),[tabindex="0"]'
            )
            const first = controls?.[0],
              last = controls?.[controls.length - 1]
            if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
              event.preventDefault()
              last?.focus()
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault()
              first?.focus()
            }
          }}
        >
          <header className='flex shrink-0 items-center justify-between gap-3 border-b border-border p-5'>
            <h2 id={titleId} className='font-semibold [text-wrap:balance]'>
              {title}
            </h2>
            <button
              type='button'
              aria-label={t('close')}
              className='grid size-11 place-items-center rounded-md hover:bg-surface-subtle'
              onClick={onClose}
            >
              <X className='size-5' aria-hidden strokeWidth={1.5} />
            </button>
          </header>
          <div className='min-h-0 flex-1 overflow-y-auto p-5'>{children}</div>
        </div>
      </div>
    </ModalLayerDepth>,
    document.body
  )
}
