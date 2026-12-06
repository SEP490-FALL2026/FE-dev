import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  evidenceFileList,
  getEvidenceFileListQueryKey
} from '~/shared/api/generated/operations/evidence-files/evidence-file-list'
import { evidenceFileLink } from '~/shared/api/generated/operations/evidence-files/evidence-file-link'
import { saasIssueEvidenceFileList } from '~/shared/api/generated/operations/saas-issues/saas-issue-evidence-file-list'
import { saasIssueEvidenceFileLink } from '~/shared/api/generated/operations/saas-issues/saas-issue-evidence-file-link'
import type { EvidenceFileListOwnerKind } from '~/shared/api/generated/model/evidence-files/evidenceFileListOwnerKind'
import { ItQueryState } from './it-query-state'
import { ItPagination } from './it-pagination'
import { itButtonClass } from './it-form'
import { useItMutationFeedback } from '../hooks/use-it-mutation-feedback'
import { useItFormat } from '../hooks/use-it-format'

export const getItEvidenceQueryKey = (ownerKind: EvidenceFileListOwnerKind, ownerId: string) =>
  getEvidenceFileListQueryKey({ ownerKind, ownerId })

export function ItEvidenceFiles({ ownerKind, ownerId }: { ownerKind: EvidenceFileListOwnerKind; ownerId: string }) {
  const { t } = useTranslation('itEvidence')
  const { formatDateTime } = useItFormat()
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: [...getItEvidenceQueryKey(ownerKind, ownerId), page],
    retry: false,
    queryFn: ({ signal }) =>
      ownerKind === 'SAAS_ISSUE'
        ? saasIssueEvidenceFileList(ownerId, { page, pageSize: 20 }, undefined, signal)
        : evidenceFileList({ ownerKind, ownerId, page, pageSize: 20 }, undefined, signal)
  })
  const feedback = useItMutationFeedback([])
  const link = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (fileId: string) => {
      const response = await (ownerKind === 'SAAS_ISSUE'
        ? saasIssueEvidenceFileLink(ownerId, fileId)
        : evidenceFileLink(fileId, { ownerKind, ownerId }))
      if (!response.data) throw new Error('EVIDENCE_LINK_EMPTY')
      const url = new URL(response.data.url)
      if (!['https:', 'http:'].includes(url.protocol) || Date.parse(response.data.expiresAt) <= Date.now())
        throw new Error('EVIDENCE_LINK_INVALID')
      const anchor = document.createElement('a')
      anchor.href = url.href
      anchor.target = '_blank'
      anchor.rel = 'noopener noreferrer'
      anchor.referrerPolicy = 'no-referrer'
      anchor.click()
    },
    onError: async (error) => {
      await query.refetch()
      await feedback.onError(error)
    }
  })
  const data = query.data?.data
  return (
    <section className='min-w-0 space-y-3' aria-label={t('title')}>
      <h3 className='font-semibold'>{t('title')}</h3>
      <ItQueryState query={query}>
        <ul className='divide-y divide-border/60'>
          {data?.items.map((file) => (
            <li key={file.id} className='flex min-w-0 flex-wrap items-center justify-between gap-3 py-3 text-sm'>
              <div className='min-w-0 flex-1'>
                <p className='truncate' title={file.fileName}>
                  {file.fileName}
                </p>
                <p className='text-right font-mono text-xs tabular-nums'>{formatDateTime(file.attachedAt)}</p>
              </div>
              <button
                type='button'
                className={itButtonClass}
                disabled={link.isPending || query.isFetching}
                aria-busy={link.isPending && link.variables === file.id}
                onClick={() => link.mutate(file.id)}
              >
                {t('download')}
              </button>
            </li>
          ))}
        </ul>
        {data?.items.length === 0 && <p className='text-sm text-muted-foreground'>{t('empty')}</p>}
        {data && (
          <ItPagination
            page={page}
            pageSize={20}
            total={data.pagination.totalItems}
            onChange={setPage}
            disabled={query.isFetching}
          />
        )}
      </ItQueryState>
    </section>
  )
}
