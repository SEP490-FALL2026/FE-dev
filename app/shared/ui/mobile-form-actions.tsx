import type { ReactNode } from 'react'

/** Keep the original form controls reachable while the mobile workspace scrolls. */
export function MobileFormActions({ children }: { children: ReactNode }) {
  return (
    <div className='sticky bottom-0 z-20 flex flex-wrap justify-end gap-3 border-t border-border/60 bg-surface pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:static md:z-auto md:bg-transparent md:pb-0'>
      {children}
    </div>
  )
}
