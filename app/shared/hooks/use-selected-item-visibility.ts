import { useLayoutEffect, useRef } from 'react'

/** Reveal the selected control by scrolling its strip, without moving the page. */
export function useSelectedItemVisibility<T extends HTMLElement>() {
  const ref = useRef<T>(null)

  useLayoutEffect(() => {
    const strip = ref.current
    if (!strip) return
    const reveal = () => {
      const selected = strip.querySelector<HTMLElement>('[aria-pressed="true"]')
      if (!selected || !strip.clientWidth) return
      const bounds = strip.getBoundingClientRect()
      const item = selected.getBoundingClientRect()
      const left = bounds.left + strip.clientLeft
      const right = left + strip.clientWidth
      if (item.left < left - 1) strip.scrollLeft += item.left - left
      else if (item.right > right + 1) strip.scrollLeft += item.right - right
    }
    reveal()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(reveal)
    observer?.observe(strip)
    window.addEventListener('resize', reveal)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', reveal)
    }
  })

  return ref
}
