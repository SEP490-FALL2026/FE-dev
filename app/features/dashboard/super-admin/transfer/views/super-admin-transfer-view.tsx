import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { TransferDetail } from '../components/transfer-detail'
import { useDashboardFormat } from '../../../dashboard-ui'
import {
  getDepartmentTransferGetQueryKey,
  useDepartmentTransferGet
} from '~/shared/api/generated/operations/department-transfers/department-transfer-get'
import { getDepartmentTransferChangeListQueryKey } from '~/shared/api/generated/operations/department-transfers/department-transfer-change-list'
import { useTranslation } from 'react-i18next'
import {
  useDepartmentTransferList,
  getDepartmentTransferListQueryKey
} from '~/shared/api/generated/operations/department-transfers/department-transfer-list'
import { useDepartmentTransferReschedule } from '~/shared/api/generated/operations/department-transfers/department-transfer-reschedule'
import { useDepartmentTransferCancel } from '~/shared/api/generated/operations/department-transfers/department-transfer-cancel'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { adminButtonClass } from '../../shared/components/admin-form'
import { AdminSectionTitle } from '../../shared/components/admin-page-header'
import { ArrowLeft } from 'lucide-react'
import { usePersonnelMutationFeedback } from '../../shared/hooks/use-personnel-mutation-feedback'
import { PersonnelForm, readSuccessor, successorFields, value } from '../../shared/components/personnel-form'
import { PersonnelCard, PersonnelCode, PersonnelList } from '../../shared/components/personnel-list'
import { transferStatuses, pendingTransfer } from '../enums/transfer-status'
import { useLoggedInEmployeeId } from '../../shared/hooks/use-self-personnel'

type Action = { kind: 'reschedule' | 'cancel'; id: string }
export function SuperAdminTransferView({ employeeId, onClose }: { employeeId: string; onClose: () => void }) {
  const { t: translate } = useTranslation('adminPersonnel')
  const { formatDate } = useDashboardFormat()
  const selfEmployeeId = useLoggedInEmployeeId()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedId = searchParams.get('transferId')
  const select = (id: string | null) =>
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous)
      if (id) next.set('transferId', id)
      else next.delete('transferId')
      return next
    })
  const [page, setPage] = useState(1)
  const [action, setAction] = useState<Action | null>(null)
  const actionTransfer = useDepartmentTransferGet(action?.id ?? '', {
    query: { enabled: action?.kind === 'reschedule', retry: false }
  })
  const query = useDepartmentTransferList({ employeeId, page, pageSize: 20 }, { query: { enabled: !selectedId } })
  const feedback = usePersonnelMutationFeedback(
    [
      getDepartmentTransferListQueryKey(),
      ...(selectedId
        ? [getDepartmentTransferGetQueryKey(selectedId), getDepartmentTransferChangeListQueryKey(selectedId)]
        : [])
    ],
    () => setAction(null)
  )
  const reschedule = useDepartmentTransferReschedule({ mutation: { ...feedback, retry: false } })
  const cancel = useDepartmentTransferCancel({ mutation: { ...feedback, retry: false } })
  const pending = reschedule.isPending || cancel.isPending
  const data = query.data?.data
  return (
    <section className='space-y-5'>
      {selectedId ? (
        <TransferDetail
          employeeId={employeeId}
          key={selectedId}
          id={selectedId}
          onClose={() => select(null)}
          onAction={(kind) => setAction({ kind, id: selectedId })}
        />
      ) : (
        <>
          <button type='button' className={adminButtonClass} onClick={onClose}>
            <ArrowLeft aria-hidden strokeWidth={1.5} className='size-4' />
            {translate('backToProfile')}
          </button>
          <AdminSectionTitle title={translate('transferHistory')} />
          <AdminQueryState query={query}>
            <PersonnelList empty={!data?.items.length}>
              {data?.items.map((item) => (
                <PersonnelCard
                  key={item.id}
                  title={item.employee.fullName}
                  actions={
                    <>
                      <button type='button' className={adminButtonClass} onClick={() => select(item.id)}>
                        {translate('details.view')}
                      </button>
                      {item.status === pendingTransfer && item.employee.id !== selfEmployeeId ? (
                        <>
                          <button
                            className={adminButtonClass}
                            onClick={() => setAction({ kind: 'reschedule', id: item.id })}
                          >
                            {translate('reschedule')}
                          </button>
                          <button
                            className={adminButtonClass}
                            onClick={() => setAction({ kind: 'cancel', id: item.id })}
                          >
                            {translate('cancelEvent')}
                          </button>
                        </>
                      ) : undefined}
                    </>
                  }
                >
                  <p>{translate('transferRoute', { from: item.from.department.name, to: item.to.department.name })}</p>
                  <p className='font-mono tabular-nums'>{formatDate(item.effectiveOn)}</p>
                  <PersonnelCode code={item.status} values={transferStatuses} />
                </PersonnelCard>
              ))}
            </PersonnelList>
            <AdminPagination pagination={data?.pagination} onPageChange={setPage} disabled={query.isFetching} />
          </AdminQueryState>
        </>
      )}
      {action && action.kind === 'reschedule' && (actionTransfer.isPending || actionTransfer.isError) && (
        <AdminQueryState query={actionTransfer}>{null}</AdminQueryState>
      )}
      {action && (action.kind !== 'reschedule' || actionTransfer.data?.data) && (
        <PersonnelForm
          title={translate(action.kind === 'reschedule' ? 'reschedule' : 'cancelEvent')}
          pending={pending}
          basis='note'
          successorContext={
            action.kind === 'reschedule' && actionTransfer.data?.data
              ? {
                  departmentId: actionTransfer.data.data.from.department.id,
                  employeeId: actionTransfer.data.data.employee.id,
                  dateField: 'newEffectiveOn',
                  optional: true
                }
              : undefined
          }
          onClose={() => setAction(null)}
          fields={
            action.kind === 'reschedule'
              ? [{ name: 'newEffectiveOn', type: 'date' }, { name: 'reason', maxLength: 1000 }, ...successorFields]
              : [{ name: 'reason', maxLength: 1000 }]
          }
          onSubmit={(values) => {
            if (pending) return
            const groundsNote = value(values, 'groundsNote')
            if (action.kind === 'reschedule')
              reschedule.mutate({
                id: action.id,
                data: {
                  newEffectiveOn: value(values, 'newEffectiveOn'),
                  reason: value(values, 'reason'),
                  groundsNote,
                  successor: readSuccessor(values)
                }
              })
            else if (action.id) cancel.mutate({ id: action.id, data: { reason: value(values, 'reason'), groundsNote } })
          }}
        />
      )}
    </section>
  )
}
