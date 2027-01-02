import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { NoticeVersionBodyDto } from '~/shared/api/generated/model/monitoring-notices'
import {
  getMonitoringNoticeCurrentGetQueryKey,
  useMonitoringNoticeCurrentGet
} from '~/shared/api/generated/operations/monitoring-notices/monitoring-notice-current-get'
import { useMonitoringNoticeVersionCreate } from '~/shared/api/generated/operations/monitoring-notices/monitoring-notice-version-create'
import { getDeviceListQueryKey } from '~/shared/api/generated/operations/devices/device-list'
import { getMyDeviceListQueryKey } from '~/shared/api/generated/operations/my-devices/my-device-list'
import { AdminField, adminButtonClass, adminInputClass, adminPrimaryClass } from '../../shared/components/admin-form'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { useAdminMutationFeedback } from '../../shared/hooks/use-admin-mutation-feedback'

const fields = ['collected', 'notCollected', 'purpose', 'retention', 'stopRight'] as const
const emptyDraft: NoticeVersionBodyDto = {
  collected: '',
  notCollected: '',
  purpose: '',
  retention: '',
  stopRight: '',
  includesToolStatus: false,
  includesAccountIdentity: false,
  requiresReacknowledgement: false
}

export function MonitoringNoticePanel() {
  const { t } = useTranslation('admin')
  const current = useMonitoringNoticeCurrentGet()
  const [draft, setDraft] = useState<NoticeVersionBodyDto | null>(null)
  const [checking, setChecking] = useState(false)
  const feedback = useAdminMutationFeedback(
    [getMonitoringNoticeCurrentGetQueryKey(), getDeviceListQueryKey(), getMyDeviceListQueryKey()],
    () => setDraft(null)
  )
  const publish = useMonitoringNoticeVersionCreate({ mutation: { ...feedback, retry: false } })
  const notice = current.data?.data
  const forced = Boolean(
    notice &&
    draft &&
    ((!notice.includesToolStatus && draft.includesToolStatus) ||
      (!notice.includesAccountIdentity && draft.includesAccountIdentity))
  )
  const pending = checking || publish.isPending

  return (
    <section className='space-y-5 rounded-lg border border-border bg-surface p-5 sm:p-6'>
      <h2 className='text-lg font-semibold'>{t('oversight.notice.current')}</h2>
      <AdminQueryState query={current}>
        {notice ? (
          <div className='space-y-3'>
            <p className='text-sm text-muted-foreground'>
              {t('oversight.notice.version', { version: notice.versionNumber })}
            </p>
            <dl className='grid gap-3 md:grid-cols-2'>
              {fields.map((field) => (
                <div key={field}>
                  <dt className='text-sm font-medium'>{t(`oversight.notice.${field}`)}</dt>
                  <dd className='whitespace-pre-wrap break-words text-sm text-muted-foreground'>{notice[field]}</dd>
                </div>
              ))}
            </dl>
            <ul className='space-y-1 text-sm'>
              {notice.includesToolStatus && <li>{t('oversight.notice.toolStatus')}</li>}
              {notice.includesAccountIdentity && <li>{t('oversight.notice.accountIdentity')}</li>}
              {notice.requiresReacknowledgement && <li>{t('oversight.notice.reacknowledge')}</li>}
            </ul>
          </div>
        ) : (
          <p className='text-sm text-muted-foreground'>{t('oversight.notice.empty')}</p>
        )}
        {!draft && (
          <button
            type='button'
            className={adminButtonClass}
            onClick={() =>
              setDraft(
                notice
                  ? {
                      collected: notice.collected,
                      notCollected: notice.notCollected,
                      purpose: notice.purpose,
                      retention: notice.retention,
                      stopRight: notice.stopRight,
                      includesToolStatus: notice.includesToolStatus,
                      includesAccountIdentity: notice.includesAccountIdentity,
                      requiresReacknowledgement: false
                    }
                  : { ...emptyDraft }
              )
            }
          >
            {t('oversight.notice.draft')}
          </button>
        )}
        {draft && (
          <form
            className='space-y-4'
            onSubmit={async (event) => {
              event.preventDefault()
              if (pending || fields.some((field) => !draft[field].trim())) return
              setChecking(true)
              try {
                const latest = await current.refetch()
                if (latest.isError) return
                if (latest.data?.data?.id !== notice?.id) {
                  toast.error(t('oversight.notice.changed'), { id: 'monitoring-notice-changed' })
                  return
                }
                publish.mutate({
                  data: { ...draft, requiresReacknowledgement: forced || draft.requiresReacknowledgement }
                })
              } finally {
                setChecking(false)
              }
            }}
          >
            <div className='grid gap-4 md:grid-cols-2'>
              {fields.map((field) => (
                <AdminField key={field} label={t(`oversight.notice.${field}`)} description='' required>
                  <textarea
                    required
                    maxLength={4000}
                    rows={3}
                    className={adminInputClass}
                    value={draft[field]}
                    onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
                  />
                </AdminField>
              ))}
            </div>
            {(['includesToolStatus', 'includesAccountIdentity', 'requiresReacknowledgement'] as const).map((field) => (
              <label key={field} className='flex items-start gap-2 text-sm'>
                <input
                  type='checkbox'
                  checked={field === 'requiresReacknowledgement' ? forced || draft[field] : Boolean(draft[field])}
                  disabled={pending || (field === 'requiresReacknowledgement' && forced)}
                  onChange={(event) => setDraft({ ...draft, [field]: event.target.checked })}
                />
                {t(
                  `oversight.notice.${field === 'includesToolStatus' ? 'toolStatus' : field === 'includesAccountIdentity' ? 'accountIdentity' : 'reacknowledge'}`
                )}
              </label>
            ))}
            <div className='flex gap-2'>
              <button className={adminPrimaryClass} type='submit' disabled={pending}>
                {t('oversight.notice.publish')}
              </button>
              <button className={adminButtonClass} type='button' disabled={pending} onClick={() => setDraft(null)}>
                {t('oversight.notice.cancel')}
              </button>
            </div>
          </form>
        )}
      </AdminQueryState>
    </section>
  )
}
