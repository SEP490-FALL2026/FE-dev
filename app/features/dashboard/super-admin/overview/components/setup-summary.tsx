import { useTranslation } from 'react-i18next'
import { setupProgress, type SetupStep } from '../overview-model'

export function SetupSummary({ steps }: { steps: SetupStep[] }) {
  const { t: translate } = useTranslation('admin')
  const { complete, total, percent } = setupProgress(steps)
  const summary = total
    ? translate('overview.redesign.progressSummary', { complete, total })
    : translate('overview.redesign.noProgress')
  return (
    <section className='flex items-center gap-4 p-5' aria-label={translate('overview.redesign.readiness')}>
      {percent !== null && (
        <div
          role='progressbar'
          aria-label={translate('overview.redesign.progressLabel')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-valuetext={summary}
          className='relative grid size-20 shrink-0 place-items-center text-lg font-semibold tabular-nums'
        >
          <svg
            viewBox='0 0 80 80'
            aria-hidden
            className='absolute inset-0 size-full -rotate-90'
            fill='none'
            stroke='currentColor'
            strokeWidth='6'
          >
            <circle cx='40' cy='40' r='36' className='text-border/60' />
            <circle
              cx='40'
              cy='40'
              r='36'
              className='text-primary'
              pathLength='100'
              strokeDasharray={`${(complete / total) * 100} 100`}
              strokeLinecap='round'
            />
          </svg>
          {translate('overview.redesign.percent', { value: percent })}
        </div>
      )}
      <div>
        <h2 className='text-base font-semibold'>
          {translate(
            total && complete === total ? 'overview.redesign.readyTitle' : 'overview.redesign.inProgressTitle'
          )}
        </h2>
        <p className='mt-1 text-sm text-muted-foreground'>{summary}</p>
      </div>
    </section>
  )
}
