import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { useProvisioningTaskEvidenceFileList } from '~/shared/api/generated/operations/provisioning-tasks/provisioning-task-evidence-file-list'
import { provisioningTaskEvidenceFileLink } from '~/shared/api/generated/operations/provisioning-tasks/provisioning-task-evidence-file-link'
import { useItFormat as useWorkspaceFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { ItQueryState } from '../../shared/components/it-query-state'
import { itButtonClass } from '../../shared/components/it-form'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'

export function ProvisioningEvidenceFiles({ taskId }: { taskId: string }) {
  const { t } = useTranslation('itProvisioning')
  const { formatDateTime } = useWorkspaceFormat()
  const [hidden, setHidden] = useState(false)
  const query = useProvisioningTaskEvidenceFileList(taskId, { query: { retry: false, staleTime: 0 } })
  const feedback = useItMutationFeedback([])
  const link = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (fileId: string) => {
      const result = await provisioningTaskEvidenceFileLink(taskId, fileId)
      if (!result.data) throw new Error('EVIDENCE_LINK_EMPTY')
      const url = new URL(result.data.url)
      if (!['https:', 'http:'].includes(url.protocol) || Date.parse(result.data.expiresAt) <= Date.now())
        throw new Error('EVIDENCE_LINK_EXPIRED')
      const anchor = document.createElement('a')
      anchor.href = url.href
      anchor.target = '_blank'
      anchor.rel = 'noopener noreferrer'
      anchor.referrerPolicy = 'no-referrer'
      anchor.click()
    },
    onError: async (error) => {
      if (axios.isAxiosError<{ error?: { code?: string } }>(error) && error.response?.status === 404) {
        if (error.response.data?.error?.code === 'PROVISIONING_TASK.EVIDENCE_FILE_NOT_FOUND') {
          await query.refetch()
        } else {
          setHidden(true)
        }
      }
      await feedback.onError(error)
    }
  })
  const unavailable = hidden || (axios.isAxiosError(query.error) && query.error.response?.status === 404)
  if (unavailable) return null
  return (
    <section className='min-w-0 space-y-3' aria-label={t('evidenceFiles.title')}>
      <h3 className='font-semibold'>{t('evidenceFiles.title')}</h3>
      <ItQueryState query={query}>
        <ul className='divide-y divide-border/60'>
          {query.data?.data?.items.map((file) => (
            <li key={file.id} className='flex min-w-0 flex-wrap items-center justify-between gap-3 py-3 text-sm'>
              <div className='min-w-0 flex-1'>
                <p className='truncate' title={file.fileName}>
                  {file.fileName}
                </p>
                <p className='text-muted-foreground'>{t(`evidenceFiles.stages.${file.stage}`)}</p>
                <p className='text-right font-mono text-xs tabular-nums'>{formatDateTime(file.attachedAt)}</p>
              </div>
              <button
                type='button'
                className={itButtonClass}
                disabled={link.isPending || query.isFetching}
                aria-busy={link.isPending && link.variables === file.id}
                onClick={() => link.mutate(file.id)}
              >
                {t('evidenceFiles.download')}
              </button>
            </li>
          ))}
        </ul>
        {query.data?.data?.items.length === 0 && (
          <p className='text-sm text-muted-foreground'>{t('evidenceFiles.empty')}</p>
        )}
      </ItQueryState>
    </section>
  )
}
