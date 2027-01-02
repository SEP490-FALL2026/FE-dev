import { useState } from 'react'
import axios from 'axios'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { EvidenceFileListOwnerKind } from '~/shared/api/generated/model/evidence-files/evidenceFileListOwnerKind'
import { evidenceFileList } from '~/shared/api/generated/operations/evidence-files/evidence-file-list'
import { evidenceFileLink } from '~/shared/api/generated/operations/evidence-files/evidence-file-link'
import { provisioningTaskEvidenceFileList } from '~/shared/api/generated/operations/provisioning-tasks/provisioning-task-evidence-file-list'
import { provisioningTaskEvidenceFileLink } from '~/shared/api/generated/operations/provisioning-tasks/provisioning-task-evidence-file-link'
import { useDashboardFormat } from '../../../dashboard-ui'
import { adminButtonClass } from '../../shared/components/admin-form'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminPagination } from '../../shared/components/admin-pagination'

export function AuditEvidence({ resourceType, ownerId }: { resourceType: string; ownerId: string }) {
  const { t } = useTranslation('admin')
  const [open, setOpen] = useState(false)
  const kind =
    resourceType === 'PROVISIONING_TASK'
      ? resourceType
      : Object.values(EvidenceFileListOwnerKind).find((value) => value === resourceType)
  if (!kind) return null
  return (
    <div className='mt-3 space-y-3 border-t border-border pt-3'>
      <button className={adminButtonClass} type='button' aria-expanded={open} onClick={() => setOpen(!open)}>
        {t('oversight.audit.evidence.title')}
      </button>
      {open && <EvidenceList ownerKind={kind} ownerId={ownerId} />}
    </div>
  )
}

function EvidenceList({
  ownerKind,
  ownerId
}: {
  ownerKind: EvidenceFileListOwnerKind | 'PROVISIONING_TASK'
  ownerId: string
}) {
  const { t } = useTranslation('admin')
  const { formatDateTime } = useDashboardFormat()
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ['audit-evidence', ownerKind, ownerId, page],
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      if (ownerKind === 'PROVISIONING_TASK') {
        const result = await provisioningTaskEvidenceFileList(ownerId, undefined, signal)
        return { items: result.data?.items ?? [], pagination: undefined }
      }
      const result = await evidenceFileList({ ownerKind, ownerId, page, pageSize: 20 }, undefined, signal)
      return { items: result.data?.items ?? [], pagination: result.data?.pagination }
    }
  })
  const download = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (fileId: string) => {
      const result =
        ownerKind === 'PROVISIONING_TASK'
          ? await provisioningTaskEvidenceFileLink(ownerId, fileId)
          : await evidenceFileLink(fileId, { ownerKind, ownerId })
      if (!result.data || !(Date.parse(result.data.expiresAt) > Date.now())) throw new Error('EVIDENCE_LINK_EXPIRED')
      const url = new URL(result.data.url)
      if (!['https:', 'http:'].includes(url.protocol)) throw new Error('EVIDENCE_LINK_INVALID')
      const anchor = document.createElement('a')
      anchor.href = url.href
      anchor.target = '_blank'
      anchor.rel = 'noopener noreferrer'
      anchor.referrerPolicy = 'no-referrer'
      anchor.click()
    },
    onError: async (error) => {
      if (axios.isAxiosError(error) && error.response?.status === 404) await query.refetch()
    }
  })
  if (axios.isAxiosError(query.error) && query.error.response?.status === 404)
    return <p role='status'>{t('oversight.audit.evidence.unavailable')}</p>
  return (
    <AdminQueryState query={query}>
      {download.isError && (
        <p role='alert' className='text-sm text-danger'>
          {t('oversight.audit.evidence.failed')}
        </p>
      )}
      {!query.data?.items.length && <p role='status'>{t('oversight.audit.evidence.empty')}</p>}
      {query.data?.items.map((file) => (
        <div key={file.id} className='flex flex-wrap items-center justify-between gap-2 text-sm'>
          <div className='min-w-0 flex-1 break-words'>
            <p>{file.fileName}</p>
            <time>{formatDateTime(file.attachedAt)}</time>
          </div>
          <button
            className={adminButtonClass}
            type='button'
            disabled={download.isPending || query.isFetching}
            onClick={() => download.mutate(file.id)}
          >
            {t('oversight.audit.evidence.download')}
          </button>
        </div>
      ))}
      <AdminPagination
        pagination={query.data?.pagination}
        onPageChange={setPage}
        disabled={query.isFetching || download.isPending}
      />
    </AdminQueryState>
  )
}
