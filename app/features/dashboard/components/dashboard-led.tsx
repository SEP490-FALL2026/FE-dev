import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

type LedTarget = {
  top: number
  left: number
  width: number
  height: number
  radius: number
  clip: string
  sequence: number
}

const cardSelector =
  ':is(div, section, article, aside, li, button, input, select, textarea).border[class*="rounded"], [role="combobox"][class*="rounded"], .workspace-overview-hero, .admin-overview-hero, .manager-overview-hero, .page-banner, .soft-panel'
const duration = 600

/** One decorative light travels through the header and visible content in reading order. */
export function DashboardLed() {
  const [target, setTarget] = useState<LedTarget | null>(null)

  useEffect(() => {
    const main = document.querySelector<HTMLElement>('.dashboard-main')
    if (!main) return
    const header = main.parentElement?.querySelector<HTMLElement>('.dashboard-topbar')

    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let timer: ReturnType<typeof setTimeout> | undefined
    let index = 0
    let sequence = 0

    const tick = () => {
      if (document.hidden || motion?.matches || document.documentElement.dataset.theme !== 'dark') {
        setTarget(null)
        return
      }
      const viewport = main.getBoundingClientRect()
      const cards = Array.from(main.querySelectorAll<HTMLElement>(cardSelector))
        .filter((card) => {
          const rect = card.getBoundingClientRect()
          return (
            !card.closest('[role="dialog"], [aria-modal="true"], nav, table') &&
            rect.width > 80 &&
            rect.height > 40 &&
            rect.bottom > viewport.top &&
            rect.top < viewport.bottom &&
            rect.right > viewport.left &&
            rect.left < viewport.right &&
            getComputedStyle(card).visibility !== 'hidden'
          )
        })
        .sort((a, b) => {
          const first = a.getBoundingClientRect()
          const second = b.getBoundingClientRect()
          return Math.abs(first.top - second.top) < 8 ? first.left - second.left : first.top - second.top
        })
      const targets = header && header.getBoundingClientRect().width > 0 ? [header, ...cards] : cards
      if (targets.length) {
        const card = targets[index % targets.length]
        const rect = card.getBoundingClientRect()
        setTarget({
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
          radius: parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0,
          clip:
            card === header
              ? 'none'
              : `inset(${Math.max(-10, viewport.top - rect.top + 2)}px ${Math.max(-10, rect.right - viewport.right + 2)}px ${Math.max(-10, rect.bottom - viewport.bottom + 2)}px ${Math.max(-10, viewport.left - rect.left + 2)}px)`,
          sequence: sequence++
        })
        index = (index + 1) % targets.length
      } else setTarget(null)
      timer = setTimeout(tick, duration)
    }
    const restart = () => {
      clearTimeout(timer)
      index = 0
      setTarget(null)
      tick()
    }
    const observer = new MutationObserver(restart)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    main.addEventListener('scroll', restart, { passive: true })
    window.addEventListener('resize', restart)
    document.addEventListener('visibilitychange', restart)
    motion?.addEventListener('change', restart)
    tick()
    return () => {
      clearTimeout(timer)
      observer.disconnect()
      main.removeEventListener('scroll', restart)
      window.removeEventListener('resize', restart)
      document.removeEventListener('visibilitychange', restart)
      motion?.removeEventListener('change', restart)
    }
  }, [])

  if (!target) return null
  return createPortal(
    <svg
      aria-hidden='true'
      className='dashboard-led'
      style={{
        top: target.top - 2,
        left: target.left - 2,
        width: target.width + 4,
        height: target.height + 4,
        clipPath: target.clip
      }}
      key={target.sequence}
    >
      <defs>
        <linearGradient id='dashboard-neon-gradient' x1='0%' y1='100%' x2='100%' y2='0%'>
          <stop offset='0%' stopColor='#ff1bae' />
          <stop offset='45%' stopColor='#b33cff' />
          <stop offset='100%' stopColor='#19baff' />
        </linearGradient>
      </defs>
      <rect x='2' y='2' width={target.width} height={target.height} rx={target.radius} />
    </svg>,
    document.body
  )
}
