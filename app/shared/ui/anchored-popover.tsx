import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

export function AnchoredPopover({
  anchor,
  id,
  labelId,
  onClose,
  children,
  compact = false,
  placement = 'below'
}: {
  anchor: RefObject<HTMLButtonElement | null>
  id: string
  labelId: string
  onClose: () => void
  children: ReactNode
  compact?: boolean
  placement?: 'below' | 'above'
}) {
  const panel = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const position = () => {
      if (!anchor.current || !panel.current) return
      const bounds = anchor.current.getBoundingClientRect()
      const margin = 16
      panel.current.style.left = `${Math.max(margin, Math.min(bounds.right - panel.current.offsetWidth, window.innerWidth - panel.current.offsetWidth - margin))}px`
      if (placement === 'above') {
        panel.current.style.top = 'auto'
        panel.current.style.bottom = `${window.innerHeight - bounds.top + 12}px`
        panel.current.style.maxHeight = `${Math.max(0, bounds.top - 12 - margin)}px`
        return
      }
      const below = bounds.bottom + 12
      const height = panel.current.scrollHeight
      const top =
        compact && below + height + margin > window.innerHeight ? Math.max(margin, bounds.top - height - 8) : below
      panel.current.style.bottom = ''
      panel.current.style.top = `${top}px`
      panel.current.style.maxHeight = `${Math.max(0, window.innerHeight - top - margin)}px`
    }
    position()
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [anchor, compact, placement])

  useEffect(() => {
    panel.current?.focus()
  }, [])

  useEffect(() => {
    const outside = (event: Event) => {
      if (
        event.target instanceof Node &&
        !panel.current?.contains(event.target) &&
        !anchor.current?.contains(event.target)
      ) {
        onClose()
      }
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      onClose()
      anchor.current?.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [anchor, onClose])

  return createPortal(
    <div
      ref={panel}
      id={id}
      role='dialog'
      aria-labelledby={labelId}
      tabIndex={-1}
      className={`fixed z-40 flex ${compact ? 'w-56 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-lg' : 'w-[min(36rem,calc(100vw-2rem))] overflow-hidden rounded-xl'} flex-col border border-border bg-surface text-foreground shadow-xl outline-none`}
    >
      {children}
    </div>,
    document.body
  )
}
