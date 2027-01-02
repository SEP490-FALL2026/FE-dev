import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import type { AssignmentPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/license-assignments'
import {
  getLicenseAssignmentListQueryKey,
  useLicenseAssignmentList,
  useLicenseAssignmentSetMachineAccount
} from '~/shared/api/generated/operations/license-assignments'
import { getItAdminListQueryKey, itAdminList } from '~/shared/api/generated/operations/it-admins/it-admin-list'
import { ItEmpty, ItQueryState } from '../shared/components/it-query-state'
import { ItPagination } from '../shared/components/it-pagination'
import { ItField, ItFormDialog, itButtonClass, itInputClass } from '../shared/components/it-form'
import { useItMutationFeedback } from '../shared/hooks/use-it-mutation-feedback'
import { getItError } from '../shared/hooks/it-errors'

export function StockHolders({ subscriptionId, planId }: { subscriptionId?: string; planId?: string }) {
  const { t } = useTranslation('itAdmin')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<{ item: AssignmentPageResponseDtoDataItemsItem; flag: boolean }>()
  const personal = !subscriptionId && !planId
  const [employeeId, setEmployeeId] = useState('')
  const query = useLicenseAssignmentList({
    subscriptionId,
    planId,
    ...(personal ? { kind: 'PERSONAL', employeeId: employeeId || undefined } : {}),
    activeOnly: 'true',
    page,
    pageSize: 20
  })
  const admins = useQuery({
    queryKey: [...getItAdminListQueryKey(), 'active-seat-holders'],
    enabled: personal || !!query.data?.data?.items.some((item) => item.kind === 'PERSONAL'),
    queryFn: async ({ signal }) => {
      const ids = new Map<string, string>()
      let current = 1
      let lastPage: number
      do {
        const response = await itAdminList({ page: current, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('IT Admin directory unavailable')
        for (const item of response.data.items) ids.set(item.employeeId, item.fullName + ' · ' + item.employeeCode)
        lastPage = response.data.pagination.totalPages
        current += 1
      } while (current <= lastPage)
      return ids
    }
  })
  return (
    <section className='space-y-3'>
      <h3 className='font-medium'>{t('stock.holders')}</h3>
      {personal && (
        <ItField label={t('machineSeat.filter')}>
          <select
            className={itInputClass}
            value={employeeId}
            onChange={(event) => {
              setPage(1)
              setEmployeeId(event.target.value)
            }}
          >
            <option value=''>{t('machineSeat.all')}</option>
            {Array.from(admins.data ?? []).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </ItField>
      )}
      <ItQueryState query={query}>
        {query.data?.data?.items.length ? (
          <ul className='divide-y divide-border rounded-md border border-border'>
            {query.data.data.items.map((item) => (
              <li key={item.id} className='flex flex-wrap justify-between gap-2 p-3 text-sm'>
                <div className='min-w-0'>
                  <p className='truncate' title={item.employee.fullName}>
                    {item.employee.fullName} · {item.employee.employeeCode}
                  </p>
                  {personal && (
                    <p className='break-words text-muted-foreground'>
                      {item.plan.applicationName} · {item.plan.planName}
                    </p>
                  )}
                  {item.isMachineAccount && (
                    <p className='break-words text-muted-foreground'>
                      {t('machineSeat.flag')} · {item.machineAccountNote}
                    </p>
                  )}
                </div>
                {item.revocation && <span className='text-muted-foreground'>{t('stock.revoking')}</span>}
                {item.kind === 'PERSONAL' && (
                  <div className='flex gap-2'>
                    {admins.isSuccess && admins.data.has(item.employeeId) && (
                      <button className={itButtonClass} type='button' onClick={() => setEditing({ item, flag: true })}>
                        {t(item.isMachineAccount ? 'machineSeat.edit' : 'machineSeat.enable')}
                      </button>
                    )}
                    {item.isMachineAccount && (
                      <button className={itButtonClass} type='button' onClick={() => setEditing({ item, flag: false })}>
                        {t('machineSeat.disable')}
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
      {admins.isError && <ItQueryState query={admins}>{null}</ItQueryState>}
      {query.data?.data && (
        <ItPagination page={page} pageSize={20} total={query.data.data.pagination.totalItems} onChange={setPage} />
      )}
      {editing && (
        <MachineSeatDialog
          key={`${editing.item.id}:${editing.flag}`}
          {...editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </section>
  )
}

function MachineSeatDialog({
  item,
  flag,
  onClose
}: {
  item: AssignmentPageResponseDtoDataItemsItem
  flag: boolean
  onClose: () => void
}) {
  const { t } = useTranslation('itAdmin')
  const [note, setNote] = useState(item.machineAccountNote ?? '')
  const feedback = useItMutationFeedback([getLicenseAssignmentListQueryKey()], onClose)
  const mutation = useLicenseAssignmentSetMachineAccount({ mutation: feedback })
  const editing = flag && item.isMachineAccount
  const blocked =
    (editing && note.trim() === item.machineAccountNote?.trim()) ||
    (flag && !note.trim()) ||
    (mutation.isError && getItError(mutation.error).key === 'unknownOutcome')
  return (
    <ItFormDialog
      title={t(editing ? 'machineSeat.edit' : flag ? 'machineSeat.enable' : 'machineSeat.disable')}
      submitLabel={t(editing ? 'machineSeat.saveReason' : flag ? 'machineSeat.mark' : 'machineSeat.unmark')}
      pending={mutation.isPending}
      submitDisabled={blocked}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (mutation.isPending || blocked) return
        mutation.mutate({ id: item.id, data: { isMachineAccount: flag, ...(flag ? { note: note.trim() } : {}) } })
      }}
    >
      <p>
        {item.employee.fullName} · {item.plan.applicationName} · {item.plan.planName}
      </p>
      {flag && (
        <ItField label={t('machineSeat.reason')}>
          <textarea
            className={itInputClass}
            required
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </ItField>
      )}
    </ItFormDialog>
  )
}
