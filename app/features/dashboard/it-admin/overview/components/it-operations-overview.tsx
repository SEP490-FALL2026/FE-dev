import { useTranslation } from 'react-i18next'
import { useEffect, useRef } from 'react'
import { ItUsageChart } from './it-usage-chart'
import '~/shared/ui/workspace.css'

export function ItOperationsOverview() {
  const { t: translate } = useTranslation('itAdmin')
  const pageRef = useRef<HTMLElement>(null)
  useEffect(() => {
    pageRef.current?.focus()
  }, [])
  return (
    <section ref={pageRef} tabIndex={-1} className='space-y-6 outline-none'>
      <h1 className='text-xl font-semibold tracking-tight [text-wrap:balance] sm:text-2xl'>{translate('title')}</h1>
      <ItUsageChart />
    </section>
  )
}
