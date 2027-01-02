import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { SaasIssueResponseDtoData } from '~/shared/api/generated/model/saas-issues'
import {
  getSaasIssueEntryListQueryKey,
  getSaasIssueGetQueryKey,
  getSaasIssueListQueryKey,
  saasIssueAddMessage,
  saasIssueReopen,
  useSaasIssueEntryList
} from '~/shared/api/generated/operations/saas-issues'
import { getEmployeeDashboardGetQueryKey } from '~/shared/api/generated/operations/dashboards/employee-dashboard-get'
import { getItAdminDashboardGetQueryKey } from '~/shared/api/generated/operations/dashboards/it-admin-dashboard-get'
import { useApiWrite } from '~/shared/api/use-api-write'
import { formatDateTime } from '~/shared/lib/format-date-time'
import {
  AdminField,
  AdminFormDialog,
  adminButtonClass,
  adminInputClass,
  adminPrimaryClass
} from '~/shared/ui/form-dialog'
import { LoadingIndicator } from '~/shared/ui/page-loading'

const pageSize = 20
const organizationDate = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })

export function SaasIssueConversation({
  issue,
  reporter,
  canWrite
}: {
  issue: NonNullable<SaasIssueResponseDtoData>
  reporter: boolean
  canWrite: boolean
}) {
  const { t, i18n } = useTranslation('common')
  const { t: stateLabel } = useTranslation('employee')
  const [page, setPage] = useState(1)
  const [message, setMessage] = useState('')
  const [reopenOpen, setReopenOpen] = useState(false)
  const query = useSaasIssueEntryList(issue.id, { page, pageSize })
  const items = query.data?.data?.items ?? []
  const pagination = query.data?.data?.pagination
  const invalidate = [
    getSaasIssueGetQueryKey(issue.id),
    getSaasIssueEntryListQueryKey(issue.id),
    getSaasIssueListQueryKey(),
    getEmployeeDashboardGetQueryKey(),
    getItAdminDashboardGetQueryKey()
  ]
  const write = useApiWrite({
    mutationFn: (body: string) => saasIssueAddMessage(issue.id, { body }),
    invalidate,
    onSuccess: () => setMessage('')
  })
  const openIssue =
    issue.state === 'NEW' ||
    issue.state === 'IN_PROGRESS' ||
    issue.state === 'WAITING_REPORTER' ||
    issue.state === 'WAITING_PROVIDER' ||
    issue.state === 'RESOLVED'
  const canReopen =
    reporter &&
    canWrite &&
    issue.state === 'RESOLVED' &&
    issue.reopenUntil &&
    organizationDate.format(new Date()) <= issue.reopenUntil

  return (
    <section className='space-y-4 rounded-lg border border-border bg-surface p-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h3 className='font-semibold'>{t('saasConversation.title')}</h3>
        {canReopen && (
          <button type='button' className={adminButtonClass} onClick={() => setReopenOpen(true)}>
            {t('saasConversation.reopen')}
          </button>
        )}
      </div>
      {query.isPending && <LoadingIndicator message={t('saasConversation.loading')} />}
      {query.isError ? (
        <div role='alert' className='space-y-2'>
          <p>{t('saasConversation.loadFailed')}</p>
          <button className={adminButtonClass} type='button' onClick={() => void query.refetch()}>
            {t('selfService.refresh')}
          </button>
        </div>
      ) : (
        <>
          {query.isSuccess && items.length === 0 && (
            <p className='text-sm text-muted-foreground'>{t('saasConversation.empty')}</p>
          )}
          <ul className='divide-y divide-border'>
            {items.map((item) => (
              <li key={item.id} className='space-y-1 py-3 text-sm'>
                <div className='flex flex-wrap justify-between gap-2'>
                  <p className='font-medium'>{item.author?.fullName ?? t('saasConversation.system')}</p>
                  <time className='text-right font-mono text-muted-foreground tabular-nums'>
                    {formatDateTime(item.createdAt, i18n.language)}
                  </time>
                </div>
                {item.toState && (
                  <p className='text-muted-foreground'>
                    {stateLabel(`statuses.${item.toState}`, { defaultValue: item.toState })}
                  </p>
                )}
                {item.body && <p className='whitespace-pre-wrap [overflow-wrap:anywhere]'>{item.body}</p>}
              </li>
            ))}
          </ul>
          {!!pagination && pagination.totalPages > 1 && (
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
                disabled={page >= pagination.totalPages || query.isFetching}
                onClick={() => setPage(page + 1)}
              >
                {t('saasConversation.next')}
              </button>
            </div>
          )}
        </>
      )}
      {canWrite && openIssue && (
        <form
          className='grid gap-3'
          onSubmit={(event) => {
            event.preventDefault()
            if (message.trim()) write.mutate(message.trim())
          }}
        >
          <AdminField label={t('saasConversation.message')} description={t('saasConversation.noSecrets')}>
            <textarea
              className={adminInputClass}
              required
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </AdminField>
          <button
            type='submit'
            className={`${adminPrimaryClass} justify-self-start`}
            disabled={!message.trim() || write.blocked}
            aria-busy={write.isPending}
          >
            {t(write.isPending ? 'saasConversation.sending' : 'saasConversation.send')}
          </button>
          {write.uncertain && (
            <button
              type='button'
              className={`${adminButtonClass} justify-self-start`}
              onClick={() => window.location.reload()}
            >
              {t('selfService.refresh')}
            </button>
          )}
        </form>
      )}
      {reopenOpen && canReopen && (
        <ReopenIssue id={issue.id} invalidate={invalidate} onClose={() => setReopenOpen(false)} />
      )}
    </section>
  )
}

function ReopenIssue({
  id,
  invalidate,
  onClose
}: {
  id: string
  invalidate: readonly (readonly unknown[])[]
  onClose: () => void
}) {
  const { t } = useTranslation('common')
  const [reason, setReason] = useState('')
  const write = useApiWrite({
    mutationFn: (text: string) => saasIssueReopen(id, { reason: text }),
    invalidate,
    errorMessage: (code) =>
      code === 'SAAS_ISSUE.REOPEN_WINDOW_ENDED' ? t('saasConversation.reopenExpired') : undefined,
    onSuccess: onClose
  })
  return (
    <AdminFormDialog
      title={t('saasConversation.reopen')}
      pending={write.isPending}
      onClose={onClose}
      submitDisabled={!reason.trim() || write.blocked}
      submitLabel={t('saasConversation.reopen')}
      onSubmit={(event) => {
        event.preventDefault()
        if (reason.trim()) write.mutate(reason.trim())
      }}
    >
      <AdminField label={t('saasConversation.reason')}>
        <textarea
          className={adminInputClass}
          required
          maxLength={1000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </AdminField>
    </AdminFormDialog>
  )
}
