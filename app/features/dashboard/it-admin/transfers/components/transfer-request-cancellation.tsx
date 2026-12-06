import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation } from '@tanstack/react-query'
import { accessRequestCancelForDeparture } from '~/shared/api/generated/operations/access-requests/access-request-cancel-for-departure'
import { accessRequestLineCloseForDeparture } from '~/shared/api/generated/operations/group-requests/access-request-line-close-for-departure'
import { getAccessRequestListQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-list'
import { ItField, ItFormDialog, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { ItEvidenceUpload } from '../../shared/components/it-evidence-upload'
import { useItEvidenceUpload } from '../../shared/hooks/use-it-evidence-upload'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { useItWorkAccess } from '../../shared/hooks/use-it-work-access'
import {
  readTransferOpenRequests,
  useTransferOpenRequests,
  type TransferOpenRequest
} from '../hooks/use-transfer-open-requests'

export function TransferRequestCancellation({
  employeeId,
  departmentId,
  enabled
}: {
  employeeId: string
  departmentId: string
  enabled: boolean
}) {
  const { t } = useTranslation('itTransfers')
  const access = useItWorkAccess(departmentId)
  const query = useTransferOpenRequests(employeeId, departmentId, enabled && access.canAct)
  const [selected, setSelected] = useState('')
  const item = query.data?.find((request) => request.id === selected)
  if (!enabled || !access.canAct) return null
  return (
    <section className='space-y-3 rounded-lg border border-border bg-surface p-5'>
      <h2 className='font-semibold'>{t('cancellation.title')}</h2>
      <p className='text-sm text-muted-foreground'>{t('cancellation.hint')}</p>
      <ItQueryState query={query}>
        {query.data?.map((request) => (
          <div
            key={request.id}
            className='flex flex-wrap items-center justify-between gap-3 border-b border-border/50 py-3 text-sm'
          >
            <span className='min-w-0 break-words'>{request.name}</span>
            <button
              type='button'
              className={itButtonClass}
              disabled={query.isFetching}
              onClick={() => setSelected(request.id)}
            >
              {t(request.group ? 'cancellation.closeLine' : 'cancellation.closeRequest')}
            </button>
          </div>
        ))}
        {query.data?.length === 0 && <ItEmpty />}
      </ItQueryState>
      {item && (
        <TransferCancellationDialog
          item={item}
          employeeId={employeeId}
          departmentId={departmentId}
          canAct={access.canAct && !query.isFetching}
          onClose={() => setSelected('')}
        />
      )}
    </section>
  )
}

export function TransferCancellationDialog({
  item,
  employeeId,
  departmentId,
  canAct,
  onClose
}: {
  item: TransferOpenRequest
  employeeId: string
  departmentId: string
  canAct: boolean
  onClose: () => void
}) {
  const { t } = useTranslation('itTransfers')
  const [note, setNote] = useState('')
  const lock = useRef(false)
  const upload = useItEvidenceUpload('CANCELLATION_EVIDENCE')
  const requiresFiles = item.state === 'EXECUTING'
  const feedback = useItMutationFeedback([['it-transfer-open-requests'], getAccessRequestListQueryKey()], onClose)
  const mutation = useMutation({
    retry: false,
    mutationFn: async () => {
      const fresh = (await readTransferOpenRequests(employeeId, departmentId)).find((request) => request.id === item.id)
      if (!fresh || fresh.state !== item.state || fresh.group !== item.group)
        throw new Error('TRANSFER_REQUEST_CHANGED')
      const data = {
        cause: 'BENEFICIARY_TRANSFERRED' as const,
        note: note.trim(),
        ...(requiresFiles ? { evidenceDocumentIds: upload.ids } : {})
      }
      return item.group
        ? accessRequestLineCloseForDeparture(item.id, employeeId, data)
        : accessRequestCancelForDeparture(item.id, data)
    },
    ...feedback,
    onError: async (error) => {
      upload.reject(error)
      await feedback.onError(error)
    },
    onSettled: () => {
      lock.current = false
    }
  })
  const valid = canAct && !!note.trim() && (!requiresFiles || upload.ready)
  return (
    <ItFormDialog
      title={t(item.group ? 'cancellation.closeLine' : 'cancellation.closeRequest')}
      pending={mutation.isPending || upload.pending}
      onClose={onClose}
      submitLabel={t('cancellation.confirm')}
      submitDisabled={!valid}
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || mutation.isPending || lock.current) return
        lock.current = true
        mutation.mutate()
      }}
    >
      <p className='text-sm text-muted-foreground'>{t('cancellation.hint')}</p>
      <ItField label={t('cancellation.reason')} required>
        <textarea
          required
          maxLength={1000}
          className={itInputClass}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </ItField>
      {requiresFiles && <ItEvidenceUpload upload={upload} disabled={mutation.isPending} />}
    </ItFormDialog>
  )
}
