import { useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { toast } from 'sonner'
import { useSaasIssueEvidenceFileList } from '~/shared/api/generated/operations/saas-issues/saas-issue-evidence-file-list'
import { saasIssueEvidenceFileLink } from '~/shared/api/generated/operations/saas-issues/saas-issue-evidence-file-link'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { EmployeeButton, EmployeePagination, EmployeeQueryState } from '../../shared/components/employee-api-ui'
import { useEmployeeFeedback } from '../../shared/hooks/use-employee-feedback'

export function EmployeeIssueEvidence({ issueId }: { issueId: string }) {
  const { t } = useTranslation('employee')
  const { formatDateTime } = useWorkspaceFormat()
  const [page, setPage] = useState(1)
  const [hidden, setHidden] = useState(false)
  const locked = useRef(false)
  const feedback = useEmployeeFeedback([])
  const query = useSaasIssueEvidenceFileList(issueId, { page, pageSize: 20 }, { query: { retry: false } })
  const link = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (fileId: string) => {
      const response = await saasIssueEvidenceFileLink(issueId, fileId)
      if (!response.data) throw new Error('EVIDENCE_LINK_EMPTY')
      const url = new URL(response.data.url)
      const expiresAt = Date.parse(response.data.expiresAt)
      if (!['https:', 'http:'].includes(url.protocol) || !Number.isFinite(expiresAt) || expiresAt <= Date.now())
        throw new Error('EVIDENCE_LINK_EXPIRED')
      const anchor = document.createElement('a')
      anchor.href = url.href
      anchor.target = '_blank'
      anchor.rel = 'noopener noreferrer'
      anchor.referrerPolicy = 'no-referrer'
      anchor.click()
    },
    onError: async (error) => {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        setHidden(true)
        toast.error(t('evidenceFiles.unavailable'), { id: 'employee-evidence' })
      } else await feedback.onReadError(error)
    },
    onSettled: () => {
      locked.current = false
    }
  })
  if (hidden || (axios.isAxiosError(query.error) && query.error.response?.status === 404)) return null
  const files = !query.isError ? query.data?.data : null
  return (
    <section className='min-w-0 space-y-3 border-t border-border/60 pt-4' aria-label={t('evidenceFiles.title')}>
      <h3 className='font-semibold'>{t('evidenceFiles.title')}</h3>
      <EmployeeQueryState query={query} empty={!files?.items.length} emptyTitle={t('evidenceFiles.empty')} />
      {files && (
        <>
          <ul className='divide-y divide-border/60'>
            {files.items.map((file) => (
              <li key={file.id} className='flex min-w-0 flex-wrap items-center justify-between gap-3 py-3 text-sm'>
                <div className='min-w-0 flex-1'>
                  <p className='truncate' title={file.fileName}>
                    {file.fileName}
                  </p>
                  <p className='text-right font-mono text-xs text-muted-foreground tabular-nums'>
                    {formatDateTime(file.attachedAt)}
                  </p>
                </div>
                <EmployeeButton
                  disabled={link.isPending || query.isFetching || feedback.blocked}
                  busy={link.isPending && link.variables === file.id}
                  onClick={() => {
                    if (!locked.current && !feedback.blocked) {
                      locked.current = true
                      link.mutate(file.id)
                    }
                  }}
                >
                  {feedback.retrySeconds
                    ? t('retryAfter', { seconds: feedback.retrySeconds })
                    : t('evidenceFiles.download', { name: file.fileName })}
                </EmployeeButton>
              </li>
            ))}
          </ul>
          <EmployeePagination
            pagination={files.pagination}
            onPage={setPage}
            busy={query.isFetching || link.isPending}
          />
        </>
      )}
    </section>
  )
}
