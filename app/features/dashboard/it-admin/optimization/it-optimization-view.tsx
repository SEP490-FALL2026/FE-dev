import { useState } from 'react'
import { Ghost } from 'lucide-react'
import { ItPageHeader } from '../shared/components/it-page-header'
import { useSearchParams } from 'react-router'
import { ItChoiceSelect } from '../shared/components/it-choice-select'
import { OptimizationEscalation } from './components/optimization-escalation'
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
import { ItField, ItFormDialog, itButtonClass, itInputClass } from '../shared/components/it-form'
import { useItMutationFeedback } from '../shared/hooks/use-it-mutation-feedback'
import { useRecommendationAccess } from './hooks/use-recommendation-access'
import { useItFormat } from '../shared/hooks/use-it-format'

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
  if (escalating)
    return (
      <OptimizationEscalation
        ids={Object.keys(selectedIds)}
        labels={selectedIds}
        onBack={() => {
          setEscalating(false)
          setSelectedIds({})
        }}
      />
    )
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
      <div className='soft-panel grid gap-4 p-4 sm:grid-cols-2'>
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
        <p className='text-sm text-muted-foreground sm:col-span-2'>{t('selectionHint')}</p>
        <button
          type='button'
          className={`${itButtonClass} sm:col-span-2 sm:justify-self-end`}
          disabled={!Object.keys(selectedIds).length}
          onClick={() => setEscalating(true)}
        >
          {t('escalate')}
        </button>
      </div>
      <ItQueryState query={query}>
        {query.data?.data?.items.length ? (
          <div className='divide-y divide-border rounded-lg border border-border bg-surface'>
            {query.data.data.items.map((item) => (
              <article key={item.id} className='flex items-center gap-3 p-4'>
                {(item.group === 'G3' || item.group === 'G4') && item.tier === 'MONITOR' && item.state === 'OPEN' && (
                  <label className='flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-surface-subtle has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary'>
                    <input
                      type='checkbox'
                      className='size-4 cursor-pointer'
                      aria-label={t('select', {
                        employee: item.holder?.employeeCode ?? t('unavailable'),
                        application: item.application.applicationName
                      })}
                      checked={!!selectedIds[item.id]}
                      disabled={!selectedIds[item.id] && Object.keys(selectedIds).length >= 100}
                      onChange={(event) =>
                        setSelectedIds((previous) => {
                          const next = { ...previous }
                          if (event.target.checked)
                            next[item.id] = [item.holder?.employeeCode, item.application.applicationName]
                              .filter(Boolean)
                              .join(' · ')
                          else delete next[item.id]
                          return next
                        })
                      }
                    />
                  </label>
                )}
                <div className='min-w-0 flex-1'>
                  <h2 className='font-medium'>
                    {item.application.applicationName} · {item.plan.planName}
                  </h2>
                  <p className='text-sm text-muted-foreground'>
                    {item.holder?.employeeCode ?? t(item.group === 'G1' ? 'vacantHolder' : 'holderUnavailable')}
                  </p>
                  <p className='text-sm text-muted-foreground'>
                    {t(`optimization.groups.${item.group}`, { defaultValue: t('unavailable') })}
                    {item.tier && <> · {t(item.tier, { defaultValue: t('unavailable') })}</>}
                  </p>
                  <p className='text-sm'>
                    {t(`optimization.states.${item.state}`, { defaultValue: t('unavailable') })}
                  </p>
                </div>
                <button type='button' className={`${itButtonClass} shrink-0`} onClick={() => setSelectedId(item.id)}>
                  {t('details')}
                </button>
              </article>
            ))}
          </div>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
      <ItPagination page={page} total={query.data?.data?.pagination.totalItems ?? 0} pageSize={20} onChange={setPage} />
    </section>
  )
}
