import { AppWindow, Check, Plus, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { RecommendationPageResponseDtoDataItemsItem } from '~/shared/api/generated/model'
import { itButtonClass } from '../../shared/components/it-form'

export function OptimizationRecommendationList({
  items,
  selectedIds,
  onToggle,
  onDetails
}: {
  items: RecommendationPageResponseDtoDataItemsItem[]
  selectedIds: Record<string, string>
  onToggle: (item: RecommendationPageResponseDtoDataItemsItem) => void
  onDetails: (id: string) => void
}) {
  const { t: translate } = useTranslation('itOptimization')
  const selectionFull = Object.keys(selectedIds).length >= 100

  return (
    <div className='space-y-3'>
      {items.map((item) => {
        const isSelected = !!selectedIds[item.id]
        const canSelect =
          (item.group === 'G3' || item.group === 'G4') && item.tier === 'MONITOR' && item.state === 'OPEN'
        const title = `${item.application.applicationName} · ${item.plan.planName}`
        const holder =
          item.holder?.employeeCode ?? translate(item.group === 'G1' ? 'vacantHolder' : 'holderUnavailable')

        return (
          <article
            key={item.id}
            className={`flex min-w-0 flex-col gap-4 rounded-lg border p-4 transition-colors duration-150 sm:flex-row sm:items-center sm:justify-between sm:gap-6 ${
              isSelected
                ? 'border-primary/50 bg-primary-soft ring-1 ring-primary/15'
                : 'border-border bg-surface hover:border-primary/25'
            }`}
          >
            <div className='flex min-w-0 flex-1 items-start gap-3'>
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-md border ${
                  isSelected
                    ? 'border-primary/20 bg-surface/70 text-primary-ink'
                    : 'border-border bg-surface-subtle text-muted-foreground'
                }`}
              >
                <AppWindow aria-hidden strokeWidth={1.5} className='size-5' />
              </span>
              <div className='min-w-0 space-y-2'>
                <h2 className='truncate text-sm font-semibold text-foreground sm:text-base' title={title}>
                  {title}
                </h2>
                <p className='flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground'>
                  <UserRound aria-hidden strokeWidth={1.5} className='size-3.5 shrink-0' />
                  <span className='truncate font-mono tabular-nums' title={holder}>
                    {holder}
                  </span>
                </p>
                <div className='flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground'>
                  {item.usageLabels?.includes('OTHER_ACCOUNT') && <span>{translate('otherAccountLabel')}</span>}
                  <span>
                    {translate(`optimization.groups.${item.group}`, { defaultValue: translate('unavailable') })}
                  </span>
                  {item.tier && (
                    <>
                      <span aria-hidden>·</span>
                      <span>{translate(item.tier, { defaultValue: translate('unavailable') })}</span>
                    </>
                  )}
                  <span className='inline-flex items-center gap-1.5 rounded-md border border-border bg-surface/80 px-2 py-0.5 font-medium text-foreground'>
                    <span
                      aria-hidden
                      className={`size-1.5 rounded-full ${item.state === 'OPEN' ? 'bg-primary' : 'bg-muted-foreground/60'}`}
                    />
                    {translate(`optimization.states.${item.state}`, { defaultValue: translate('unavailable') })}
                  </span>
                </div>
              </div>
            </div>
            <div className='grid shrink-0 grid-cols-2 gap-2 sm:flex sm:items-center'>
              <button type='button' className={itButtonClass} onClick={() => onDetails(item.id)}>
                {translate('details')}
              </button>
              {canSelect && (
                <button
                  type='button'
                  className={`${itButtonClass} min-w-28`}
                  aria-label={translate(isSelected ? 'selectedLabel' : 'select', {
                    employee: holder,
                    application: item.application.applicationName
                  })}
                  aria-pressed={isSelected}
                  disabled={!isSelected && selectionFull}
                  onClick={() => onToggle(item)}
                >
                  {isSelected ? (
                    <Check aria-hidden strokeWidth={1.5} className='size-4' />
                  ) : (
                    <Plus aria-hidden strokeWidth={1.5} className='size-4' />
                  )}
                  {translate(isSelected ? 'selectedButton' : 'selectButton')}
                </button>
              )}
            </div>
          </article>
        )
      })}
    </div>
  )
}
