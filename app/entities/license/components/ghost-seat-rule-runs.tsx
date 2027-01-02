import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getGhostSeatDecisionListQueryKey,
  getGhostSeatOptimizationSummaryGetQueryKey,
  getGhostSeatQueueListQueryKey,
  getGhostSeatRecommendationListQueryKey,
  getGhostSeatRuleRunListQueryKey,
  getGhostSeatSeatStateListQueryKey,
  ghostSeatRuleRunCreate,
  useGhostSeatRuleRunList,
  useGhostSeatRuleSkipList
} from '~/shared/api/generated/operations/ghost-seats'
import { getItAdminDashboardGetQueryKey } from '~/shared/api/generated/operations/dashboards/it-admin-dashboard-get'
import { useApiWrite } from '~/shared/api/use-api-write'
import { formatDateTime } from '~/shared/lib/format-date-time'
import { AdminFormDialog, adminButtonClass } from '~/shared/ui/form-dialog'

export function GhostSeatRuleRuns() {
  const { t, i18n } = useTranslation('common')
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [confirming, setConfirming] = useState(false)
  const query = useGhostSeatRuleRunList({ page, pageSize: 20 }, { query: { enabled: open } })
  const result = query.data?.data
  const write = useApiWrite({
    mutationFn: () => ghostSeatRuleRunCreate({}),
    invalidate: [
      getGhostSeatRuleRunListQueryKey(),
      getGhostSeatRecommendationListQueryKey(),
      getGhostSeatDecisionListQueryKey(),
      getGhostSeatQueueListQueryKey(),
      getGhostSeatOptimizationSummaryGetQueryKey(),
      getGhostSeatSeatStateListQueryKey(),
      getItAdminDashboardGetQueryKey()
    ],
    onSuccess: () => {
      setConfirming(false)
      setOpen(true)
      setPage(1)
    }
  })
  return (
    <section className='space-y-3 rounded-lg border border-border bg-surface p-4'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h3 className='font-semibold'>{t('ghostRuns.title')}</h3>
        <div className='flex gap-2'>
          <button type='button' className={adminButtonClass} aria-expanded={open} onClick={() => setOpen(!open)}>
            {t(open ? 'ghostRuns.hide' : 'ghostRuns.history')}
          </button>
          <button
            type='button'
            className={adminButtonClass}
            disabled={write.blocked}
            onClick={() => setConfirming(true)}
          >
            {t('ghostRuns.run')}
          </button>
        </div>
      </div>
      {open && (
        <>
          {query.isPending && <p role='status'>{t('ghostRuns.loading')}</p>}
          {query.isError && (
            <p role='alert'>
              <button type='button' className={adminButtonClass} onClick={() => void query.refetch()}>
                {t('selfService.refresh')}
              </button>
            </p>
          )}
          {query.isSuccess && !result?.items.length && <p>{t('ghostRuns.empty')}</p>}
          <ul className='divide-y divide-border'>
            {result?.items.map((row) => (
              <li key={row.id} className='grid gap-1 py-2 text-sm sm:grid-cols-[1fr_auto]'>
                <p>
                  {row.ruleSet} · {t(`ghostRuns.states.${row.status}`)}
                </p>
                <time className='font-mono text-right tabular-nums'>
                  {formatDateTime(row.startedAt, i18n.language)}
                </time>
                <p className='text-muted-foreground sm:col-span-2'>
                  {t('ghostRuns.counts', {
                    created: row.createdCount,
                    updated: row.updatedCount,
                    closed: row.closedCount,
                    skipped: row.skippedCount,
                    failed: row.failedCount
                  })}
                </p>
                {row.skippedCount > 0 && <RuleRunSkips runId={row.id} />}
              </li>
            ))}
          </ul>
          {!!result && result.pagination.totalPages > 1 && (
            <div className='flex justify-end gap-2'>
              <button
                type='button'
                className={adminButtonClass}
                disabled={page <= 1 || query.isFetching}
                onClick={() => setPage(page - 1)}
              >
                {t('saasConversation.previous')}
              </button>
              <button
                type='button'
                className={adminButtonClass}
                disabled={page >= result.pagination.totalPages || query.isFetching}
                onClick={() => setPage(page + 1)}
              >
                {t('saasConversation.next')}
              </button>
            </div>
          )}
        </>
      )}
      {confirming && (
        <AdminFormDialog
          title={t('ghostRuns.run')}
          pending={write.isPending}
          submitDisabled={write.blocked}
          onClose={() => setConfirming(false)}
          submitLabel={t('ghostRuns.run')}
          onSubmit={(event) => {
            event.preventDefault()
            write.mutate(undefined)
          }}
        >
          <p>{t('ghostRuns.confirm')}</p>
        </AdminFormDialog>
      )}
    </section>
  )
}

function RuleRunSkips({ runId }: { runId: string }) {
  const { t } = useTranslation('common')
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const query = useGhostSeatRuleSkipList(runId, { page, pageSize: 20 }, { query: { enabled: open } })
  const result = query.data?.data
  return (
    <details className='sm:col-span-2' onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className='cursor-pointer py-1 font-medium'>{t('ghostRuns.skipDetails')}</summary>
      {open && (
        <div className='space-y-2 py-2'>
          {query.isPending && <p role='status'>{t('ghostRuns.loading')}</p>}
          {query.isError && (
            <button className={adminButtonClass} type='button' onClick={() => void query.refetch()}>
              {t('selfService.refresh')}
            </button>
          )}
          {query.isSuccess && !result?.items.length && <p>{t('ghostRuns.noSkips')}</p>}
          <ul className='divide-y divide-border rounded-md border border-border'>
            {result?.items.map((item) => (
              <li key={`${item.subjectType}:${item.subjectId}:${item.gate}`} className='space-y-1 p-2'>
                <p>
                  {t(`ghostRuns.subjects.${item.subjectType}`)} · {t(`ghostRuns.gates.${item.gate}`)}
                </p>
                {item.detail.sourceName && <p className='text-muted-foreground'>{item.detail.sourceName}</p>}
                {item.detail.coverageDays != null && item.detail.requiredDays != null && (
                  <p className='text-muted-foreground'>
                    {t('ghostRuns.coverage', { days: item.detail.coverageDays, minimum: item.detail.requiredDays })}
                  </p>
                )}
              </li>
            ))}
          </ul>
          {!!result && result.pagination.totalPages > 1 && (
            <div className='flex justify-end gap-2'>
              <button
                className={adminButtonClass}
                type='button'
                disabled={page <= 1 || query.isFetching}
                onClick={() => setPage(page - 1)}
              >
                {t('saasConversation.previous')}
              </button>
              <button
                className={adminButtonClass}
                type='button'
                disabled={page >= result.pagination.totalPages || query.isFetching}
                onClick={() => setPage(page + 1)}
              >
                {t('saasConversation.next')}
              </button>
            </div>
          )}
        </div>
      )}
    </details>
  )
}
