import type { ReactNode } from 'react'

export const monitoringPanelClass = 'space-y-4 rounded-lg border border-border/80 bg-surface p-5 sm:p-6'

export function MonitoringFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='min-w-0 space-y-1'>
      <dt className='text-xs text-muted-foreground'>{label}</dt>
      <dd className='break-words text-sm [overflow-wrap:anywhere]'>{children}</dd>
    </div>
  )
}
