import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  GhostSeatKpi5GetParams,
  ThresholdListResponseDtoDataItemsItem
} from '~/shared/api/generated/model/ghost-seats'
import {
  getGhostSeatThresholdListQueryKey,
  useGhostSeatDecisionList,
  useGhostSeatKpi5Get,
  useGhostSeatThresholdDelete,
  useGhostSeatThresholdList,
  useGhostSeatThresholdSet
} from '~/shared/api/generated/operations/ghost-seats'
import { useDashboardFormat } from '../../../dashboard-ui'
import {
  AdminField,
  AdminFormDialog,
  adminButtonClass,
  adminInputClass,
  adminPrimaryClass
} from '../../shared/components/admin-form'
import { AdminSectionTitle } from '../../shared/components/admin-page-header'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { AdminEmpty, AdminQueryState } from '../../shared/components/admin-query-state'
import { useAdminMutationFeedback } from '../../shared/hooks/use-admin-mutation-feedback'
import { GhostSeatRuleRuns } from '~/entities/license/components/ghost-seat-rule-runs'

const groups = ['G1', 'G2', 'G3', 'G4'] as const
const limits = ['monitorDays', 'reviewDays', 'actionDays'] as const
const applicationIdPattern = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'

export function GhostSeatAdminPanel() {
  return (
    <div className='space-y-6'>
      <GhostSeatThresholds />
      <GhostSeatDecisions />
      <GhostSeatKpi />
      <GhostSeatRuleRuns />
    </div>
  )
}

function GhostSeatThresholds() {
  const { t } = useTranslation('admin')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<ThresholdListResponseDtoDataItemsItem | 'new'>()
  const [removing, setRemoving] = useState<ThresholdListResponseDtoDataItemsItem>()
  const query = useGhostSeatThresholdList({ page, pageSize: 20 })
  const feedback = useAdminMutationFeedback([getGhostSeatThresholdListQueryKey()], () => setRemoving(undefined))
  const remove = useGhostSeatThresholdDelete({ mutation: feedback })
  const items = query.data?.data?.items ?? []
  return (
    <section className='space-y-4 rounded-lg border border-border bg-surface p-4'>
      <AdminSectionTitle title={t('oversight.ghost.thresholds')} hint={t('oversight.ghost.nextRun')} />
      <button type='button' className={adminPrimaryClass} onClick={() => setEditing('new')}>
        {t('oversight.ghost.setThreshold')}
      </button>
      <AdminQueryState query={query}>
        {!items.length && <AdminEmpty />}
        <ul className='divide-y divide-border'>
          {items.map((item) => (
            <li className='grid gap-2 py-3 sm:grid-cols-[1fr_auto]' key={item.applicationId}>
              <div>
                <p className='font-medium'>{item.applicationName}</p>
                <p className='text-sm text-muted-foreground'>
                  {limits.map((key) => `${t(`oversight.ghost.${key}`)} ${item[key]}`).join(' · ')}
                </p>
              </div>
              <div className='flex gap-2'>
                <button type='button' className={adminButtonClass} onClick={() => setEditing(item)}>
                  {t('edit')}
                </button>
                <button type='button' className={adminButtonClass} onClick={() => setRemoving(item)}>
                  {t('oversight.ghost.reset')}
                </button>
              </div>
            </li>
          ))}
        </ul>
        <AdminPagination pagination={query.data?.data?.pagination} disabled={query.isFetching} onPageChange={setPage} />
      </AdminQueryState>
      {editing && (
        <GhostSeatThresholdForm item={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />
      )}
      {removing && (
        <AdminFormDialog
          title={t('oversight.ghost.reset')}
          submitLabel={t('oversight.ghost.reset')}
          pending={remove.isPending}
          onClose={() => setRemoving(undefined)}
          onSubmit={(e) => {
            e.preventDefault()
            if (!remove.isPending) remove.mutate({ applicationId: removing.applicationId })
          }}
        >
          <p>{t('oversight.ghost.resetHint', { name: removing.applicationName })}</p>
        </AdminFormDialog>
      )}
    </section>
  )
}

function GhostSeatThresholdForm({
  item,
  onClose
}: {
  item?: ThresholdListResponseDtoDataItemsItem
  onClose: () => void
}) {
  const { t } = useTranslation('admin')
  const [days, setDays] = useState({
    monitorDays: item?.monitorDays ?? 30,
    reviewDays: item?.reviewDays ?? 60,
    actionDays: item?.actionDays ?? 90
  })
  const valid =
    limits.every((key) => Number.isInteger(days[key]) && days[key] >= 1 && days[key] <= 365) &&
    days.monitorDays < days.reviewDays &&
    days.reviewDays < days.actionDays
  const feedback = useAdminMutationFeedback([getGhostSeatThresholdListQueryKey()], onClose)
  const write = useGhostSeatThresholdSet({ mutation: feedback })
  return (
    <AdminFormDialog
      title={t('oversight.ghost.setThreshold')}
      submitLabel={t('oversight.ghost.setThreshold')}
      onClose={onClose}
      pending={write.isPending}
      submitDisabled={!valid}
      onSubmit={(event) => {
        event.preventDefault()
        const id = item?.applicationId ?? String(new FormData(event.currentTarget).get('applicationId') ?? '')
        if (valid && id && !write.isPending) write.mutate({ applicationId: id, data: days })
      }}
    >
      {item ? (
        <p>{item.applicationName}</p>
      ) : (
        <AdminField label={t('oversight.ghost.applicationId')} description={t('formHelp.applicationThreshold')}>
          <input className={adminInputClass} name='applicationId' pattern={applicationIdPattern} required />
        </AdminField>
      )}
      <div className='grid gap-3 sm:grid-cols-3'>
        {limits.map((key) => (
          <AdminField key={key} label={t(`oversight.ghost.${key}`)}>
            <input
              className={adminInputClass}
              type='number'
              required
              min={1}
              max={365}
              value={days[key] || ''}
              onChange={(e) => setDays((current) => ({ ...current, [key]: Number(e.target.value) }))}
            />
          </AdminField>
        ))}
      </div>
      <p className='text-sm text-muted-foreground'>{t('oversight.ghost.order')}</p>
    </AdminFormDialog>
  )
}

function GhostSeatDecisions() {
  const { t } = useTranslation('admin')
  const { formatDate } = useDashboardFormat()
  const [page, setPage] = useState(1)
  const [selfOnly, setSelfOnly] = useState(false)
  const query = useGhostSeatDecisionList({ page, pageSize: 20, selfDecided: selfOnly ? 'true' : undefined })
  const items = query.data?.data?.items ?? []
  return (
    <section className='space-y-4 rounded-lg border border-border bg-surface p-4'>
      <AdminSectionTitle title={t('oversight.ghost.decisions')} />
      <label className='flex min-h-11 items-center gap-2 text-sm'>
        <input
          type='checkbox'
          checked={selfOnly}
          onChange={(e) => {
            setSelfOnly(e.target.checked)
            setPage(1)
          }}
        />
        {t('oversight.ghost.selfOnly')}
      </label>
      <AdminQueryState query={query}>
        {!items.length && <AdminEmpty />}
        <ul className='divide-y divide-border'>
          {items.map((item) => (
            <li key={item.id} className='space-y-1 py-3 text-sm'>
              <p className='font-medium'>
                {item.decidedBy.fullName} · {t(`oversight.ghost.choices.${item.choice}`)}
              </p>
              <p className='break-words'>{item.reason}</p>
              <p className='font-mono text-muted-foreground tabular-nums'>
                {formatDate(item.decidedOn)} · {item.recommendationId}
              </p>
            </li>
          ))}
        </ul>
        <AdminPagination pagination={query.data?.data?.pagination} disabled={query.isFetching} onPageChange={setPage} />
      </AdminQueryState>
    </section>
  )
}

function GhostSeatKpi() {
  const { t, i18n } = useTranslation('admin')
  const [period, setPeriod] = useState<GhostSeatKpi5GetParams>()
  const query = useGhostSeatKpi5Get(period ?? { from: '', to: '' }, { query: { enabled: !!period } })
  const result = query.data?.data
  const percent = new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 2 })
  return (
    <section className='space-y-4 rounded-lg border border-border bg-surface p-4'>
      <AdminSectionTitle title={t('oversight.ghost.kpi')} />
      <form
        className='grid items-end gap-3 sm:grid-cols-3'
        onSubmit={(event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          setPeriod({ from: String(form.get('from') ?? ''), to: String(form.get('to') ?? '') })
        }}
      >
        <AdminField label={t('oversight.from')} description=''>
          <input name='from' className={adminInputClass} type='date' required />
        </AdminField>
        <AdminField label={t('oversight.to')} description=''>
          <input name='to' className={adminInputClass} type='date' required />
        </AdminField>
        <button type='submit' className={`${adminButtonClass} justify-self-start`}>
          {t('oversight.audit.apply')}
        </button>
      </form>
      {period && (
        <AdminQueryState query={query}>
          {result && (
            <dl className='grid gap-3 sm:grid-cols-5'>
              {[
                { label: t('oversight.ghost.total'), ...result },
                ...groups.map((key) => ({ label: key, ...result.byGroup[key] }))
              ].map((row) => (
                <div key={row.label} className='rounded-md bg-surface-subtle p-3'>
                  <dt>{row.label}</dt>
                  <dd className='mt-1 text-right font-mono tabular-nums'>
                    {row.ratePercent === null ? t('none') : percent.format(row.ratePercent / 100)}
                  </dd>
                  <dd className='text-right font-mono text-muted-foreground tabular-nums'>
                    {row.numerator} / {row.denominator}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </AdminQueryState>
      )}
    </section>
  )
}
