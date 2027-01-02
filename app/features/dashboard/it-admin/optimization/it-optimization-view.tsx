import { useState } from 'react'
import { CheckCheck, Ghost, Send } from 'lucide-react'
import { ItPageHeader } from '../shared/components/it-page-header'
import { useSearchParams } from 'react-router'
import { ItChoiceSelect } from '../shared/components/it-choice-select'
import { OptimizationEscalation } from './components/optimization-escalation'
import { OptimizationRecommendationList } from './components/optimization-recommendation-list'
import { GhostSeatRecommendationListState, GhostSeatRecommendationListTier } from '~/shared/api/generated/model'
import { useTranslation } from 'react-i18next'
import { useMutation } from '@tanstack/react-query'
import {
  useGhostSeatRecommendationList,
  getGhostSeatRecommendationListQueryKey
} from '~/shared/api/generated/operations/ghost-seats/ghost-seat-recommendation-list'
import {
  useGhostSeatRecommendationGet,
  getGhostSeatRecommendationGetQueryKey
} from '~/shared/api/generated/operations/ghost-seats/ghost-seat-recommendation-get'
import { Link } from 'react-router'
import { ItOffboardingLinks } from '../shared/components/it-offboarding-links'
import { ghostSeatRecommendationReturn } from '~/shared/api/generated/operations/ghost-seats/ghost-seat-recommendation-return'
import { ItQueryState, ItEmpty } from '../shared/components/it-query-state'
import { ItPagination } from '../shared/components/it-pagination'
import { ItField, ItFormDialog, itButtonClass, itInputClass, itPrimaryClass } from '../shared/components/it-form'
import { useItMutationFeedback } from '../shared/hooks/use-it-mutation-feedback'
import { useRecommendationAccess } from './hooks/use-recommendation-access'
import { useItFormat } from '../shared/hooks/use-it-format'
import { GhostSeatRuleRuns } from '~/entities/license/components/ghost-seat-rule-runs'
import { OptimizationUsageStatus } from './components/optimization-usage-status'

export function ItOptimizationView() {
  const { t } = useTranslation('itOptimization')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const { formatDate } = useItFormat()
  const [params, setParams] = useSearchParams()
  const update = (key: string, value: string) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    })
  const page = Math.max(1, Number(params.get('optimizationPage')) || 1)
  const setPage = (value: number) => update('optimizationPage', String(value))
  const selectedId = params.get('recommendation') ?? ''
  const setSelectedId = (value: string) => update('recommendation', value)
  const [selectedIds, setSelectedIds] = useState<Record<string, string>>({})
  const selectedCount = Object.keys(selectedIds).length
  const [escalating, setEscalating] = useState(false)
  const state = Object.values(GhostSeatRecommendationListState).find(
    (value) => value === params.get('recommendationState')
  )
  const tier = Object.values(GhostSeatRecommendationListTier).find(
    (value) => value === params.get('recommendationTier')
  )
  const [returnOpen, setReturnOpen] = useState(false)
  const [reason, setReason] = useState('')
  const query = useGhostSeatRecommendationList({ page, pageSize: 20, state, tier })
  const detail = useGhostSeatRecommendationGet(selectedId, { query: { enabled: !!selectedId } })
  const selected = detail.data?.data?.recommendation
  const access = useRecommendationAccess(selected?.holder?.employeeId)
  const canReturn =
    access.canAct &&
    !detail.isError &&
    !detail.isFetching &&
    (selected?.group === 'G3' || selected?.group === 'G4') &&
    selected.state === 'RECLAIM_DECIDED'
  const returnFeedback = useItMutationFeedback(
    [getGhostSeatRecommendationListQueryKey(), getGhostSeatRecommendationGetQueryKey(selectedId)],
    () => {
      setReturnOpen(false)
      setReason('')
    }
  )
  const returnDecision = useMutation({
    mutationFn: () => ghostSeatRecommendationReturn(selectedId, { reason: reason.trim() }),
    ...returnFeedback
  })
  if (selectedId)
    return (
      <section className='space-y-5'>
        <ItQueryState query={detail}>
          {selected && (
            <>
              <ItPageHeader
                icon={Ghost}
                title={`${selected.application.applicationName} · ${selected.plan.planName}`}
                actions={
                  <button type='button' className={itButtonClass} onClick={() => setSelectedId('')}>
                    {t('optimization.back')}
                  </button>
                }
              />
              <dl className='grid gap-4 rounded-lg border border-border bg-surface p-5 sm:grid-cols-2'>
                <div>
                  <dt className='text-sm text-muted-foreground'>{t('optimization.holder')}</dt>
                  <dd>
                    {selected.holder?.employeeCode ?? t(selected.group === 'G1' ? 'vacantHolder' : 'holderUnavailable')}
                  </dd>
                </div>
                <div>
                  <dt className='text-sm text-muted-foreground'>{t('optimization.group')}</dt>
                  <dd>{t(`optimization.groups.${selected.group}`, { defaultValue: t('unavailable') })}</dd>
                </div>
                <div>
                  <dt className='text-sm text-muted-foreground'>{t('status')}</dt>
                  <dd>{t(`optimization.states.${selected.state}`, { defaultValue: t('unavailable') })}</dd>
                </div>
                {selected.usageLabels?.includes('OTHER_ACCOUNT') && (
                  <div>
                    <dt className='text-sm text-muted-foreground'>{t('otherAccountLabel')}</dt>
                    <dd>{t('otherAccountDescription')}</dd>
                  </div>
                )}
                {typeof selected.evidence.otherAccountDays === 'number' &&
                  Number.isFinite(selected.evidence.otherAccountDays) && (
                    <div>
                      <dt className='text-sm text-muted-foreground'>{t('otherAccountDays')}</dt>
                      <dd>{t('optimization.days', { count: selected.evidence.otherAccountDays })}</dd>
                    </div>
                  )}
                {selected.inactiveDays != null && (
                  <div>
                    <dt className='text-sm text-muted-foreground'>{t('optimization.inactiveDays')}</dt>
                    <dd>{t('optimization.days', { count: selected.inactiveDays })}</dd>
                  </div>
                )}
              </dl>
              {Array.isArray(selected.evidence.sources) && selected.evidence.sources.length > 0 && (
                <section className='space-y-3 rounded-lg border border-border bg-surface p-5'>
                  <h2 className='font-semibold'>{t('evidenceSources')}</h2>
                  {selected.evidence.sources.map((source: unknown, index: number) => {
                    if (!source || typeof source !== 'object') return null
                    const item = source as Record<string, unknown>
                    const name = typeof item.name === 'string' ? item.name : t('unavailable')
                    const from = typeof item.coverageFrom === 'string' ? formatDate(item.coverageFrom) : ''
                    const to = typeof item.coverageTo === 'string' ? formatDate(item.coverageTo) : ''
                    return (
                      <article key={typeof item.sourceId === 'string' ? item.sourceId : `${name}-${index}`}>
                        <h3 className='font-medium'>{name}</h3>
                        {from && to && (
                          <p className='text-sm'>
                            {t('evidenceCoverage')}: {from} – {to}
                          </p>
                        )}
                        {typeof item.activityDefinition === 'string' && (
                          <p className='text-sm text-muted-foreground'>{item.activityDefinition}</p>
                        )}
                      </article>
                    )
                  })}
                </section>
              )}
              <div className='flex flex-wrap items-start gap-3'>
                {selected.revocationTaskId && (
                  <Link
                    className={itButtonClass}
                    to={`?tab=provisioning&queue=tasks&id=${encodeURIComponent(selected.revocationTaskId)}`}
                  >
                    {t('viewRevocationTask')}
                  </Link>
                )}
                {selected.group === 'G2' && !selected.revocationTaskId && selected.holder && (
                  <ItOffboardingLinks key={selected.holder.employeeId} employeeId={selected.holder.employeeId} />
                )}
                {canReturn && (
                  <button type='button' className={itButtonClass} onClick={() => setReturnOpen(true)}>
                    {t('optimization.return')}
                  </button>
                )}
              </div>
            </>
          )}
        </ItQueryState>
        {returnOpen && (
          <ItFormDialog
            title={t('optimization.return')}
            onClose={() => setReturnOpen(false)}
            pending={returnDecision.isPending}
            submitDisabled={!canReturn || reason.trim().length < 3}
            submitLabel={t('confirm')}
            onSubmit={(event) => {
              event.preventDefault()
              if (canReturn && reason.trim().length >= 3 && !returnDecision.isPending) returnDecision.mutate()
            }}
          >
            <p className='text-sm text-muted-foreground'>{t('optimization.returnHint')}</p>
            <ItField label={t('reason')} hint={t('optimization.reasonHint')}>
              <textarea
                placeholder={translatePlaceholder('reason')}
                className={itInputClass}
                value={reason}
                minLength={3}
                maxLength={1000}
                required
                onChange={(event) => setReason(event.target.value)}
              />
            </ItField>
          </ItFormDialog>
        )}
      </section>
    )
  return (
    <section className='space-y-5'>
      <ItPageHeader icon={Ghost} title={t('optimization.title')} subtitle={t('optimization.description')} />
      <OptimizationUsageStatus />
      <GhostSeatRuleRuns />
      <div className='grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2'>
        <ItChoiceSelect
          label={t('status')}
          value={state ?? ''}
          onChange={(value) => {
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.set('recommendationState', value)
              next.delete('optimizationPage')
              return next
            })
            setSelectedIds({})
          }}
          options={[
            { value: '', label: t('all') },
            ...Object.values(GhostSeatRecommendationListState).map((value) => ({
              value,
              label: t(`optimization.states.${value}`, { defaultValue: t('unavailable') })
            }))
          ]}
        />
        <ItChoiceSelect
          label={t('tier')}
          value={tier ?? ''}
          onChange={(value) => {
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.set('recommendationTier', value)
              next.delete('optimizationPage')
              return next
            })
            setSelectedIds({})
          }}
          options={[
            { value: '', label: t('all') },
            ...Object.values(GhostSeatRecommendationListTier).map((value) => ({ value, label: t(value) }))
          ]}
        />
      </div>
      {selectedCount > 0 && (
        <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div className='flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1'>
            <p role='status' className='flex items-center gap-2 text-sm font-medium text-primary-ink'>
              <CheckCheck aria-hidden strokeWidth={1.5} className='size-4 shrink-0' />
              {t('selectedCount', { count: selectedCount })}
            </p>
            <button
              type='button'
              className='min-h-11 rounded-md px-2 text-sm text-muted-foreground transition-colors duration-150 hover:bg-surface-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary md:min-h-10'
              onClick={() => setSelectedIds({})}
            >
              {t('clearSelection')}
            </button>
          </div>
          <button type='button' className={`${itPrimaryClass} shrink-0`} onClick={() => setEscalating(true)}>
            <Send aria-hidden strokeWidth={1.5} className='size-4' />
            {t('escalate')}
          </button>
        </div>
      )}
      <ItQueryState query={query}>
        {query.data?.data?.items.length ? (
          <OptimizationRecommendationList
            items={query.data.data.items}
            selectedIds={selectedIds}
            onDetails={setSelectedId}
            onToggle={(item) =>
              setSelectedIds((previous) => {
                const next = { ...previous }
                if (next[item.id]) delete next[item.id]
                else if (Object.keys(next).length < 100)
                  next[item.id] = [item.holder?.employeeCode, item.application.applicationName]
                    .filter(Boolean)
                    .join(' · ')
                return next
              })
            }
          />
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
      <ItPagination page={page} total={query.data?.data?.pagination.totalItems ?? 0} pageSize={20} onChange={setPage} />
      {escalating && (
        <OptimizationEscalation
          ids={Object.keys(selectedIds)}
          labels={selectedIds}
          onClose={(completed) => {
            setEscalating(false)
            if (completed) setSelectedIds({})
          }}
        />
      )}
    </section>
  )
}
