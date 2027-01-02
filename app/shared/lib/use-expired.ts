import { useCallback, useSyncExternalStore } from 'react'

export function useExpired(expiresAt: string | undefined) {
  const deadline = Date.parse(expiresAt ?? '')
  const subscribe = useCallback(
    (notify: () => void) => {
      const delay = deadline - Date.now()
      if (!(delay > 0)) return () => undefined
      let timer: ReturnType<typeof setTimeout>
      function schedule() {
        const remaining = deadline - Date.now()
        if (remaining <= 0) notify()
        else timer = setTimeout(schedule, Math.min(remaining, 2147483647))
      }
      schedule()
      return () => clearTimeout(timer)
    },
    [deadline]
  )
  return useSyncExternalStore(
    subscribe,
    () => !(deadline > Date.now()),
    () => true
  )
}
