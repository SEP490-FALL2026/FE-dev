import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getNonWorkingDateListQueryKey,
  useNonWorkingDateAdd,
  useNonWorkingDateList,
  useNonWorkingDateRemove,
  useNonWorkingDateRename
} from '~/shared/api/generated/operations/operating-parameters'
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
import { organizationToday } from '~/shared/lib/organization-today'

type DateEntry = { date: string; reason: string }

export function NonWorkingDates() {
  const { t } = useTranslation('admin')
  const { formatDate } = useDashboardFormat()
  const [page, setPage] = useState(1)
  const [upcoming, setUpcoming] = useState(true)
  const [editing, setEditing] = useState<DateEntry | 'add'>()
  const [removing, setRemoving] = useState<DateEntry>()
  const today = organizationToday()
  const query = useNonWorkingDateList({ page, pageSize: 20, from: upcoming ? today : undefined })
  const items = query.data?.data?.items ?? []
  const feedback = useAdminMutationFeedback([getNonWorkingDateListQueryKey()], () => setRemoving(undefined))
  const remove = useNonWorkingDateRemove({ mutation: feedback })
  return (
    <section className='space-y-4 rounded-lg border border-border bg-surface p-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <AdminSectionTitle title={t('nonWorkingDates.title')} />
        <button className={adminPrimaryClass} type='button' onClick={() => setEditing('add')}>
          {t('nonWorkingDates.add')}
        </button>
      </div>
      <label className='flex min-h-11 items-center gap-2 text-sm'>
        <input
          type='checkbox'
          checked={upcoming}
          onChange={(e) => {
            setUpcoming(e.target.checked)
            setPage(1)
          }}
        />
        {t('nonWorkingDates.upcoming')}
      </label>
      <AdminQueryState query={query}>
        {!items.length && <AdminEmpty />}
        <ul className='divide-y divide-border'>
          {items.map((item) => (
            <li className='grid gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto]' key={item.date}>
              <div>
                <time className='font-mono tabular-nums' dateTime={item.date}>
                  {formatDate(item.date)}
                </time>
                <p className='break-words text-sm text-muted-foreground'>{item.reason}</p>
              </div>
              {item.date >= today && (
                <div className='flex gap-2'>
                  <button className={adminButtonClass} type='button' onClick={() => setEditing(item)}>
                    {t('edit')}
                  </button>
                  <button className={adminButtonClass} type='button' onClick={() => setRemoving(item)}>
                    {t('nonWorkingDates.remove')}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
        <AdminPagination pagination={query.data?.data?.pagination} disabled={query.isFetching} onPageChange={setPage} />
      </AdminQueryState>
      {editing && (
        <NonWorkingDateEditor
          item={editing === 'add' ? undefined : editing}
          today={today}
          onClose={() => setEditing(undefined)}
        />
      )}
      {removing && (
        <AdminFormDialog
          title={t('nonWorkingDates.remove')}
          onClose={() => setRemoving(undefined)}
          pending={remove.isPending}
          submitLabel={t('nonWorkingDates.remove')}
          onSubmit={(e) => {
            e.preventDefault()
            if (!remove.isPending) remove.mutate({ date: removing.date })
          }}
        >
          <p>{t('nonWorkingDates.removeConfirm', { date: formatDate(removing.date) })}</p>
        </AdminFormDialog>
      )}
    </section>
  )
}

function NonWorkingDateEditor({ item, today, onClose }: { item?: DateEntry; today: string; onClose: () => void }) {
  const { t } = useTranslation('admin')
  const [date, setDate] = useState(item?.date ?? '')
  const [reason, setReason] = useState(item?.reason ?? '')
  const feedback = useAdminMutationFeedback([getNonWorkingDateListQueryKey()], onClose)
  const add = useNonWorkingDateAdd({ mutation: feedback })
  const rename = useNonWorkingDateRename({ mutation: feedback })
  const pending = add.isPending || rename.isPending
  const valid = date >= today && Boolean(reason.trim())
  return (
    <AdminFormDialog
      title={t(item ? 'nonWorkingDates.edit' : 'nonWorkingDates.add')}
      pending={pending}
      submitDisabled={!valid}
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault()
        if (!valid || pending) return
        const data = { reason: reason.trim() }
        if (item) rename.mutate({ date, data })
        else add.mutate({ data: { date, ...data } })
      }}
    >
      <AdminField label={t('nonWorkingDates.date')}>
        <input
          type='date'
          className={adminInputClass}
          required
          min={today}
          value={date}
          readOnly={!!item}
          onChange={(e) => setDate(e.target.value)}
        />
      </AdminField>
      <AdminField label={t('parameters.reason')}>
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
